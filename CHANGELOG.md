# 更新日志

本文件记录对外版本的功能与工程变更。版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

## [1.1.0] · 2026-12-24

### 新增：语音交流（离线）

- AI 解读助手新增「语音输入」按钮：录音后在本机转成文字填入输入框，可先改字再发送。识别走 Windows 自带中文引擎，不联网、不上传音频、不下载模型。
- 新增「自动朗读」开关（默认关闭）：回答生成完成后用系统中文语音读出来，偏好存在本机。
- 对「双色球 / 大乐透 / 和值 / 遗漏 / 跨度」等术语做了同音纠错，降低听错率。

### 新增：手机与远程操控

- 后端默认监听局域网，手机连同一个 Wi-Fi 即可用浏览器打开「手机版」页面：看知识库概览、问模型、翻最近开奖记录。
- 访问需要本机令牌，令牌可在设置页复制或一键重置；设置页同时显示入口链接与二维码。
- 新增飞书机器人长连接通道（不需要公网 IP、不需要内网穿透）：在飞书单聊里发「状态 / 记录 数据集名 / 任意问题」即可遥控本机工作台。安全边界固定为只读、只响应单聊，不执行任何系统命令。
- 新增消息推送：企业微信群机器人、Server 酱、通用 Webhook，用于把同步结果与异常推到手机。

### 新增：大模型接入扩展

- 内置模板从 4 个扩到 10 个：本机 Ollama、魔芋中转、MiniMax、DeepSeek、智谱 GLM、OpenAI、通义千问（DashScope 兼容模式）、月之暗面 Kimi、硅基流动、Gemini（OpenAI 兼容）。
- 模型配置区新增「快速添加」下拉：选平台即自动填好接口地址与模型名，只需粘 API Key。
- 修正智谱 `/v4`、Gemini `/v1beta/openai` 端点被错误追加 `/v1` 的问题。
- 未填 Key 的云端模板不进候选链，不影响本地优先策略。

### 工程

- 版本号 1.0.1 → 1.1.0；安装包改为随包携带飞书 SDK 运行时依赖。
- 飞书 SDK 改为运行时按需加载，缺包时只影响飞书通道，不影响工作台启动。
- 新增 `tests/remote.test.mjs`（75 条断言，7 组：authorize/Origin、远程只读+CORS、脱敏、readBody、飞书、webhook、空 Key），并加入 `npm test` 与 `npm run test:remote`。

### 安全与缺陷修复

- 远程令牌最小权限：非回环（及回环但带非白名单 Origin）请求只允许只读 GET 端点（/api/health、/api/types、/api/knowledge/status、/api/draws、/api/stats、/api/llm/presets、/api/llm/providers、/api/llm/models、/api/voice/info）与 `POST /api/llm/chat`，其余（同步、Provider 增删改、默认切换、测试连通、ASR、远程设置）一律 403。
- CORS 收紧：移除 `Access-Control-Allow-Origin: *`，仅对白名单 Origin（`null`、`file://`、本机开发端口）回显；POST/DELETE 必须为 `application/json`，否则 415；OPTIONS 预检非白名单 Origin 返回 403。
- Provider 输出统一脱敏：不再回显 `apiKey` 明文，改用 `hasApiKey`；编辑表单留空保存不会覆盖已保存的 Key，云端模板无 Key 保持 disabled；测试连通沿用服务端已存 Key。
- 请求体按字节计数，超限（普通 12MB / ASR 8MB）立即停止累积、销毁请求并返回 413 类错误；ASR 增加随机临时文件名、并发上限 2 与音频大小上限，并修复中文引擎缺失提示分支。
- 手机页首次读取 `?token=` 后立即用 `history.replaceState` 清除地址栏令牌；令牌比较改为 SHA-256 定长摘要后再 `timingSafeEqual`，不再因多字节令牌抛异常。
- 飞书只处理 `chat_type === 'p2p'`（缺失也拒绝），按 `message_id` 去重（LRU 200），新增可选 `feishu.allowOpenId` 发送者白名单。
- 推送 webhook 校验协议与 DNS 解析结果，拒绝私网/回环/链路本地/云元数据地址，不跟随重定向。
- 语音按钮按 `/api/voice/info` 能力降级；飞书状态表补齐 `connected` / `incomplete` 中文文案。

### 质量基线

`npm test` 五组共 386 项全绿：core 51 / analyzer 168 / llm 39 / pick 53 / remote 75。

### 已知限制

- Windows 安装包仍未做代码签名，首次运行可能触发 SmartScreen「未知发布者」提示（点「更多信息 → 仍要运行」即可）。
- 飞书通道需自备自建应用 App ID / App Secret；推送需自备 webhook 地址或 Server 酱 SendKey；本机模型需自行安装 Ollama 并拉取模型。
- 语音识别依赖 Windows 自带中文语音组件，系统缺失中文语音包时语音输入不可用（其余功能不受影响）。

## [1.0.1] · 2026-12-04

### 变更

- 笔名统一为「弈博云天」，同步 LICENSE、`package.json`、README、发布页口径。
- 修复「最近同步时间」显示为 `[object Object]` 的展示缺陷。
- 版本号 1.0.0 → 1.0.1，重新构建 Windows NSIS 安装包并校验 SHA-512。
- 清理本机旧备份与归档规划文档，`docs/archive/` 不随公开仓库发布。

### 质量基线

`npm test` 四组共 311 项全绿：core 51 / analyzer 168 / llm 39 / pick 53。

## [1.0.0] · 2026-11

### 首个对外版本

- **七个核心页面**：数据看板、开奖记录、走势图表、热力统计、方案研究、数据管理、系统设置，另附用户协议与隐私政策两页合规文档。
- **8 个公开彩种**：双色球、大乐透、福彩 3D、排列三、七乐彩、7 星彩、快乐 8、排列五，规则与数据源由 `shared/registry.mjs` 统一注册。
- **本地知识库**：Node 内置 `node:sqlite`，零原生编译依赖；公开开奖数据本机留存，离线可浏览。
- **LLM 客观解读面板**：本地 Ollama 优先，内置 MiniMax / DeepSeek / 中转网关预设，支持 OpenAI 兼容自定义 Provider；按优先级自动降级；密钥仅存本机；系统提示词固化合规约束。
- **SSE 流式输出**：后端转发 + 前端增量渲染，逐字输出。
- **桌面壳**：Electron 45 + electron-builder + electron-updater，NSIS 安装包支持自定义目录与快捷方式。
- **自动更新**：基于 GitHub Release，分「静默下载后提示重启」与「仅提醒」两档。
- **离线降级**：后端不可达时前端进入友好空态，不暴露原始报错。
- **合规收口**：旧版会员、命理、足球、神谕等页面下线并隔离到 `src/legacy/`，不参与打包、不挂载路由、不入库。

### 已知限制

- Windows 安装包未做代码签名，首次运行可能触发 SmartScreen「未知发布者」提示。
- 仅提供 Windows 64 位安装包；macOS / Linux 需自行按 `docs/DEPLOY-GUIDE.md` 打包。
