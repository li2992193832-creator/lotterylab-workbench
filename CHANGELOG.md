# 更新日志

本文件记录对外版本的功能与工程变更。版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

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
