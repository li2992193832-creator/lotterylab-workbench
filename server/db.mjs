/**
 * 本地知识库存储层（Node 内置 node:sqlite，零原生编译依赖）
 *
 * 表结构：
 *  - draws      历史开奖明细，(type_key, issue) 唯一幂等
 *  - sync_log   每次同步的执行日志
 *  - meta       键值元信息（预留）
 */
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DB_PATH = process.env.XC_DB_PATH || path.join(__dirname, 'data', 'knowledge.db')
// 仅确保数据库文件所在目录存在；打包到 asar 后路径由 Electron 重定向到用户目录
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })

let db = null

function openDb() {
  if (db) return db
  db = new DatabaseSync(DB_PATH)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  init()
  return db
}

function init() {
  const conn = openDb()
  conn.exec(`
    CREATE TABLE IF NOT EXISTS draws (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      type_key    TEXT    NOT NULL,
      issue       TEXT    NOT NULL,
      draw_date   TEXT    NOT NULL,
      groups_json TEXT    NOT NULL,
      source      TEXT,
      raw_json    TEXT,
      fetched_at  TEXT    NOT NULL,
      UNIQUE(type_key, issue)
    );
    CREATE INDEX IF NOT EXISTS idx_draws_type_date ON draws(type_key, draw_date DESC, issue DESC);

    CREATE TABLE IF NOT EXISTS sync_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      type_key   TEXT,
      started_at TEXT    NOT NULL,
      finished_at TEXT,
      status     TEXT    NOT NULL,
      fetched    INTEGER DEFAULT 0,
      inserted   INTEGER DEFAULT 0,
      skipped    INTEGER DEFAULT 0,
      message    TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sync_type ON sync_log(type_key, id DESC);

    CREATE TABLE IF NOT EXISTS meta (
      key   TEXT PRIMARY KEY,
      value TEXT
    );
  `)
}

/** 写入一期开奖；已存在同(彩种,期号)则跳过。返回是否新插入 */
export function upsertDraw({ typeKey, issue, drawDate, groups, source, raw }) {
  const conn = openDb()
  const stmt = conn.prepare(`
    INSERT INTO draws (type_key, issue, draw_date, groups_json, source, raw_json, fetched_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(type_key, issue) DO NOTHING
  `)
  const info = stmt.run(
    typeKey,
    String(issue),
    drawDate,
    JSON.stringify(groups),
    source,
    raw ? JSON.stringify(raw) : null,
    new Date().toISOString()
  )
  return { inserted: info.changes > 0 }
}

/** 分页查询某彩种历史开奖（新→旧） */
export function listDraws(typeKey, { limit = 50, offset = 0 } = {}) {
  const conn = openDb()
  const rows = conn
    .prepare(`SELECT type_key, issue, draw_date, groups_json, source, fetched_at
              FROM draws WHERE type_key = ?
              ORDER BY draw_date DESC, issue DESC LIMIT ? OFFSET ?`)
    .all(typeKey, limit, offset)
  return rows.map(rowToDraw)
}

/** 读取某彩种全部历史开奖（新→旧，分析层自行排序） */
export function listAllDraws(typeKey) {
  const conn = openDb()
  const rows = conn
    .prepare('SELECT type_key, issue, draw_date, groups_json, source, fetched_at FROM draws WHERE type_key = ?')
    .all(typeKey)
  return rows.map(rowToDraw)
}

/** 各彩种已存期数 */
export function countByType() {
  const conn = openDb()
  const rows = conn.prepare('SELECT type_key, COUNT(*) AS n FROM draws GROUP BY type_key').all()
  return Object.fromEntries(rows.map((r) => [r.type_key, r.n]))
}

/** 各彩种最新一期 */
export function latestPerType() {
  const conn = openDb()
  const rows = conn
    .prepare(`SELECT d.type_key, d.issue, d.draw_date
              FROM draws d
              JOIN (SELECT type_key, MAX(draw_date) AS md FROM draws GROUP BY type_key) t
                ON d.type_key = t.type_key AND d.draw_date = t.md`)
    .all()
  const out = {}
  for (const r of rows) out[r.type_key] = { issue: r.issue, drawDate: r.draw_date }
  return out
}

/** 写同步日志，返回日志 id */
export function insertSyncLog(entry) {
  const conn = openDb()
  const info = conn
    .prepare(`INSERT INTO sync_log (type_key, started_at, finished_at, status, fetched, inserted, skipped, message)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      entry.typeKey ?? null,
      entry.startedAt,
      entry.finishedAt ?? null,
      entry.status,
      entry.fetched ?? 0,
      entry.inserted ?? 0,
      entry.skipped ?? 0,
      entry.message ?? null
    )
  return Number(info.lastInsertRowid)
}

/** 最近一次同步日志（可按彩种） */
export function latestSyncLog(typeKey = null) {
  const conn = openDb()
  const row = typeKey
    ? conn.prepare('SELECT * FROM sync_log WHERE type_key = ? ORDER BY id DESC LIMIT 1').get(typeKey)
    : conn.prepare('SELECT * FROM sync_log ORDER BY id DESC LIMIT 1').get()
  return row || null
}

/** 知识库总览 */
export function statusSummary() {
  const counts = countByType()
  const latest = latestPerType()
  const logs = {}
  for (const key of Object.keys(counts)) {
    logs[key] = latestSyncLog(key)
  }
  const total = Object.values(counts).reduce((s, n) => s + n, 0)
  return { total, counts, latest, logs }
}

function rowToDraw(row) {
  return {
    typeKey: row.type_key,
    issue: row.issue,
    drawDate: row.draw_date,
    groups: JSON.parse(row.groups_json),
    source: row.source,
    fetchedAt: row.fetched_at
  }
}

/** 仅供测试/维护：清空某彩种数据 */
export function clearType(typeKey) {
  const conn = openDb()
  conn.prepare('DELETE FROM draws WHERE type_key = ?').run(typeKey)
}

/** 关闭连接（测试/维护用） */
export function closeDb() {
  if (db) {
    db.close()
    db = null
  }
}

export { DB_PATH }
