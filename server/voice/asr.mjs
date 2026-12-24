/**
 * 本地语音转写（Windows 系统中文识别引擎）
 *
 * 全部离线：不联网、不上传音频、不额外下载模型。
 * 前端把录音重采样成 16kHz / 单声道 / 16bit 的 WAV 后传上来，这里落成临时文件交给
 * System.Speech 识别，识别完立即删除临时文件。
 */
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** ASR 允许的最大 base64 音频长度（字符）与并发上限 */
export const MAX_ASR_BASE64 = 8e6
export const MAX_ASR_CONCURRENCY = 2
export const NO_ZH_ENGINE_MSG = '系统未安装中文语音识别引擎，请在系统设置里添加中文语音'

let activeRuns = 0

function asrError(message, statusCode = 400) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SCRIPT = path.join(__dirname, 'windows-asr.ps1')
const PS = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
)

export function asrSupported() {
  return process.platform === 'win32' && fs.existsSync(PS)
}

function runPs(wavPath, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      PS,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-WavPath', wavPath],
      { windowsHide: true }
    )
    let out = ''
    let err = ''
    const timer = setTimeout(() => {
      child.kill()
      reject(asrError('语音识别超时，请缩短说话时长', 504))
    }, timeoutMs)

    child.stdout.on('data', (d) => {
      out += d.toString('utf8')
    })
    child.stderr.on('data', (d) => {
      err += d.toString('utf8')
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code !== 0) {
        // 引擎缺失时脚本会先往 stdout 写标记再以非零退出，必须先识别这个分支
        if (out.includes('__NO_ZH_ENGINE__')) {
          reject(asrError(NO_ZH_ENGINE_MSG, 501))
          return
        }
        reject(new Error(`识别引擎退出（${code}）：${String(err).slice(0, 200)}`))
        return
      }
      resolve(out.trim())
    })
    child.on('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
  })
}

/**
 * 系统听写引擎对彩票术语识别率一般，这里做一层确定性的同音纠错，
 * 只纠正专有名词，不改动用户的其它表述。
 */
const TERM_FIXES = [
  [/羞涩球|双色求|双色秋|票率球|双色裘/g, '双色球'],
  [/大乐头|大乐投|打乐透|大乐偷/g, '大乐透'],
  [/三地彩|三弟彩|福彩三地/gi, '福彩3D'],
  [/排列山|排三十|排里三/g, '排列三'],
  [/排列无|排里五|排列武/g, '排列五'],
  [/七星才|七星采|七星菜/g, '七星彩'],
  [/七乐才|七乐采/g, '七乐彩'],
  [/快乐吧|快乐八/g, '快乐8'],
  [/合值|河值|和直|贺值/g, '和值'],
  [/一漏|移漏|以漏/g, '遗漏'],
  [/夸度|跨肚|跨渡/g, '跨度'],
  [/基偶|奇欧/g, '奇偶']
]

export function normalizeTerm(text) {
  let out = String(text || '')
  for (const [re, to] of TERM_FIXES) out = out.replace(re, to)
  return out
}

/**
 * 把 base64 的 WAV 转成文字
 * @param {string} b64
 * @returns {Promise<string>}
 */
export async function transcribeWavBase64(b64) {
  if (!asrSupported()) throw asrError('当前系统不支持本地语音识别（仅 Windows）', 501)

  const raw = String(b64 || '')
  if (raw.length > MAX_ASR_BASE64) throw asrError('录音文件过大，请缩短说话时长', 413)

  const buf = Buffer.from(raw, 'base64')
  if (buf.length < 2048) throw asrError('录音太短，请多说一会儿')
  if (activeRuns >= MAX_ASR_CONCURRENCY) throw asrError('语音识别忙，请稍后再试', 503)

  // 随机临时文件名，避免并发/撞名；结束后 await 清理
  const tmp = path.join(os.tmpdir(), `lotterylab-asr-${crypto.randomUUID()}.wav`)
  activeRuns += 1
  try {
    await fs.promises.writeFile(tmp, buf)
    const text = await runPs(tmp)
    if (text === '__NO_ZH_ENGINE__' || text.includes('__NO_ZH_ENGINE__')) throw asrError(NO_ZH_ENGINE_MSG, 501)
    return normalizeTerm(text)
  } finally {
    activeRuns -= 1
    await fs.promises.rm(tmp, { force: true }).catch(() => {})
  }
}