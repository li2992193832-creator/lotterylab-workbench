# 部署与运行指南（一步一步操作版）

> 适用对象：想下载安装使用的普通用户、想从源码跑起来或二次开发的开发者、准备把项目发布到 GitHub 的发布者。
> 所有命令在项目根目录执行；Windows 用 PowerShell，macOS / Linux 用终端。
> 合规前提：本软件仅用于公开数据学习、可视化研究与本地模拟体验，不投注、不代购、不预测、不推荐号码；历史统计不代表未来概率。

---

## 0. 先分清三种东西

| 名称 | 是什么 | 给谁用 |
|------|--------|--------|
| **安装包 EXE**（`lotterylab-workbench-setup-1.0.1.exe`） | 打包好的 Windows 桌面客户端，双击安装即可用 | 普通用户 |
| **源码归档 ZIP**（`source-lotterylab-workbench-1.0.1.zip`） | 工程全部源码，不含依赖与打包产物 | 开发者、二次开发、备份 |
| **Git 仓库**（GitHub / Gitee 等） | 托管源码与版本历史，Release 里挂安装包 | 发布者 |

> 安装包运行**不依赖**本机安装 Node.js；只有从源码运行或重新打包时才需要 Node 环境。

---

## 路线 A：普通用户 —— 下载 EXE 安装使用（Windows 10 / 11，64 位）

### A1. 下载安装包

在 GitHub Release 页面（或分发渠道）下载下面这个文件：

```
lotterylab-workbench-setup-1.0.1.exe
```

同目录下的 `.blockmap`、`latest.yml` 是自动更新用的差分与清单文件，**用户不需要单独下载**；只要安装包本身即可完成安装。

### A2. （可选）核对安装包完整性

在安装包所在目录打开 PowerShell，计算 SHA-512，与发布页公布的值比对：

```powershell
Get-FileHash -Algorithm SHA512 .\lotterylab-workbench-setup-1.0.1.exe
```

输出的哈希去掉空格、转小写后，应与 `release/latest.yml` 中 `sha512` 一致。当前构建参考值（**重新打包后以 latest.yml 为准**）：

```
大小：144,863,555 字节
SHA-512：C50FVONRQLcJf3EdmT4RC1+cE8rbwbQ9mnj1QkRr22YagaXXnCG5EGB9z4scGmnnnbnKK6lsglsjXbHAjIQ1qQ==
```

### A3. 安装

1. 双击 `lotterylab-workbench-setup-1.0.1.exe`；
2. 安装向导允许**自定义安装目录**，可选择是否创建「桌面快捷方式」和「开始菜单快捷方式」；
3. 点击安装，等待完成后启动。

### A4. 首次启动的 SmartScreen 提示怎么处理

当前安装包**未做代码签名**，首次运行时 Windows / SmartScreen 可能弹出「未知发布者」蓝色提示：

- 这是未签名程序的常规提示，不代表软件有风险；
- 点「更多信息」→「仍要运行 / 仍要安装」即可放行；
- 后续持续由同一发布者发布后，系统信誉会逐步积累。

### A5. 首次使用

1. 启动后进入「数据看板」，在「数据管理」页可手动同步公开开奖公告（首次需要联网拉取公开数据）；
2. 同步完成后，离线也能浏览已留存的历史数据与图表；
3. 「AI 解读」面板默认走本机 Ollama；本机没有 Ollama 时，可在面板「模型配置」里填入云端 Provider 的 API Key 后启用（密钥仅存本机）；
4. 软件所有数据保存在本机，不上传任何服务器。

### A6. 数据存在哪里、如何清空

桌面端把知识库数据库与模型配置写到系统用户目录（不写安装目录）：

- Windows 路径：`%APPDATA%\LotteryLab 彩研工作台\`
  - `knowledge.db`：本地知识库 SQLite
  - `llm-config.json`：模型 Provider 配置（含本机保存的 API Key）
- 浏览器形态开发时，主题、免责确认、对话历史存在浏览器 localStorage（键名：`ll_theme`、`ll_notice`、`ll-llm-messages-v1`）。

卸载软件后，如需彻底清空本机数据，删除上述用户目录下的文件即可。

### A7. 卸载

- 方式一：Windows「设置 → 应用 → 已安装的应用」找到「LotteryLab 彩研工作台」卸载；
- 方式二：安装目录下运行卸载程序；
- 卸载不自动删除用户目录下的数据库与配置，需要按 A6 手动清理。

---

## 路线 B：从源码部署运行（开发者 / 二次开发）

### B1. 环境准备

| 工具 | 版本要求 | 说明 |
|------|----------|------|
| Node.js | **≥ 22**（本机验证 v22.23.2） | 运行后端、前端构建与打包；后端使用 Node 内置 `node:sqlite`，18 / 20 均不支持该模块 |
| npm | 随 Node 自带 | 包管理 |
| Git | 任意近期版本 | 拉取 / 推送源码（仅用 ZIP 源码可不需要） |

检查版本：

```powershell
node -v
npm -v
git --version
```

**构建缓存位置（Windows）**：本工程打包脚本（`electron:build`）已把 npm、Electron、NSIS 构建缓存指到工程同级 `F:\.tool-cache\`（`npm-cache` / `electron` / `electron-builder` / `localappdata`），不写入系统盘。若在其他机器打包，缓存默认落在系统用户目录；如需改到其他盘，调整 `package.json` 的 `electron:build` 脚本内对应路径即可。

### B2. 获取源码

**方式一：Git 克隆（推荐，便于后续更新与提交）**

```powershell
git clone https://github.com/li2992193832-creator/lotterylab-workbench.git
cd lotterylab-workbench
```

**方式二：解压源码归档 ZIP**

解压 `source-lotterylab-workbench-1.0.1.zip`，进入解压出的 `lotterylab-workbench-1.0.1` 目录。

### B3. 安装依赖

```powershell
npm install
```

国内网络如安装慢，可切换 npmmirror 镜像后再装：

```powershell
npm config set registry https://registry.npmmirror.com
npm install
```

### B4. 跑回归测试（打包 / 改动后先过基线）

```powershell
npm test
```

预期五组全部通过：

```
core 51 / analyzer 168 / llm 39 / pick 53 / remote 75，共 386 项，0 失败
```

也可单独跑某一组：

```powershell
npm run test:core
npm run test:analyzer
npm run test:llm
npm run test:pick
npm run test:remote
```

### B5. 开发运行（两种形态）

**形态一：浏览器形态开发（后端 + 前端分开起）**

终端 1 —— 启动本地后端（`127.0.0.1:3001`，启动时自动同步一次公开数据）：

```powershell
npm run server
```

终端 2 —— 启动前端开发服务器（`http://localhost:3000`，`/api` 代理到后端）：

```powershell
npm run dev
```

浏览器打开 `http://localhost:3000`。

**形态二：Electron 客户端开发态**

```powershell
npm run electron:dev
```

### B6. 打包出 Windows 安装包

国内网络先设置 Electron 二进制镜像，避免直连 GitHub 下载超时（PowerShell）：

```powershell
$env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
```

依次执行：

```powershell
npm test
npm run build:electron
npm run electron:build
```

产物输出到 `release/` 目录：

| 文件 | 用途 |
|------|------|
| `lotterylab-workbench-setup-1.0.1.exe` | Windows NSIS 安装包 |
| `lotterylab-workbench-setup-1.0.1.exe.blockmap` | 增量更新差分文件 |
| `latest.yml` | 更新清单（版本、文件名、大小、SHA-512） |
| `win-unpacked/` | 解包后的免安装目录，可直接运行调试 |

> 只构建前端静态产物（不打 Electron 包）用：`npm run build`；客户端渲染层构建用：`npm run build:electron`。

### B7. 后端环境变量（可选覆盖）

| 变量 | 默认 | 说明 |
|------|------|------|
| `XC_PORT` | `3001` | 后端监听端口 |
| `XC_HOST` | `127.0.0.1` | 监听地址 |
| `XC_SYNC_ON_START` | `1` | 启动时是否先同步一次，`0` 关闭 |
| `XC_SYNC_INTERVAL_MIN` | `30` | 定时同步间隔（分钟），`0` 关闭 |
| `XC_DB_PATH` | 用户目录 `knowledge.db` | 知识库 SQLite 路径 |
| `XC_LLM_CONFIG_PATH` | 用户目录 `llm-config.json` | 模型配置文件路径 |

---

## 路线 C：发布到 GitHub（发布者）

> 完整发版链路、代码签名路径对比、更新校验 FAQ 见 [`docs/release/GITHUB-RELEASE-GUIDE.md`](release/GITHUB-RELEASE-GUIDE.md)。本节为最短操作顺序。

### C1. 建空仓库

在 GitHub 账号 `li2992193832-creator` 下新建**空仓库** `lotterylab-workbench`：不要勾选初始化 README / .gitignore / LICENSE（避免与本地冲突）。

### C2. 仓库占位（本地已替换）

`package.json` 的 `build.publish` 与 `src/components/layout/LlLayout.vue` 的 `repoUrl` 已填为 `li2992193832-creator/lotterylab-workbench`，无需再改。核对配置应为：

```json
"publish": [
  {
    "provider": "github",
    "owner": "li2992193832-creator",
    "repo": "lotterylab-workbench",
    "releaseType": "release"
  }
]
```

### C3. 提交并推送源码

```powershell
git add .
git commit -m "chore: LotteryLab 彩研工作台 v1.0.0 初始提交"
git branch -M main
git remote add origin https://github.com/li2992193832-creator/lotterylab-workbench.git
git push -u origin main
```

> 未保存凭证时会要求登录；密码处使用 GitHub 个人访问令牌（PAT），或由 Git Credential Manager 浏览器授权。

### C4. 打 Release 并上传附件

1. 仓库页 **Releases → Draft a new release**；
2. Tag 填 `v1.0.1`（与 `package.json` 版本一致，前面加 `v`），选择 **Create new tag on publish**；
3. 标题 `LotteryLab 彩研工作台 v1.0.1`，正文从 [`RELEASE-TEMPLATE.md`](release/RELEASE-TEMPLATE.md) 复制，填入更新说明与固定免责段；
4. 把 `release/` 下三个文件一起拖入附件区：
   - `lotterylab-workbench-setup-1.0.1.exe`
   - `lotterylab-workbench-setup-1.0.1.exe.blockmap`
   - `latest.yml`
5. 确认不是 Prerelease / 草稿后发布。

### C5. 源码归档 ZIP 的用途

`source-lotterylab-workbench-1.0.1.zip` 由 `git archive` 生成，只含已跟踪源码，可用于：

- 无 Git 环境时在仓库网页分批上传源码；
- 作为离线源码备份；
- 上传到其他源码平台（Gitee / GitCode 等）作对照镜像。

> 归档内不含 `node_modules/`、`dist/`、`release/`、本地数据库、证书与备份文件；这些已在 `.gitignore` 排除。

### C6. 发布前必查

- [ ] `npm test` 五组全绿（386 项）；
- [ ] `latest.yml` 的 `size` / `sha512` 与磁盘 exe 完全一致；
- [ ] 未提交证书、API Key、本地数据库、日志、备份；
- [ ] 免责声明在软件内、README、Release 页三处一致；
- [ ] Release 文案未使用禁用词（必中、稳赚、大师推荐、高概率号码等）。

---

## 常见问题

**检查更新提示失败 / 已是最新？**
先核对 `publish.owner/repo` 是否真实、Release 是否公开、`latest.yml` 是否上传、版本号是否高于已安装版本。

**更新下载 404？**
安装包文件名与 `latest.yml` 的 `path` 不一致，或 exe 未上传到同一 Release；重新打包并比对 `size` / `sha512`。

**SmartScreen 拦截？**
未签名程序的常规提示；接入代码签名证书后可缓解。免费受信任根代码签名证书不存在；可选路径见发布指南第 6 节。

**本机数据会不会被提交到仓库？**
不会。`server/data/`、用户目录知识库、`llm-config.json`、日志、证书均被忽略或落在本机用户目录。

**本机没有 Ollama，AI 面板能用吗？**
可以。在面板「模型配置」新增或启用 OpenAI 兼容云端 Provider（填 baseURL、API Key、模型名），保存后按优先级自动降级调用；密钥仅存本机。

**支持 macOS / Linux 安装包吗？**
当前只构建了 Windows NSIS 包；macOS / Linux 安装包需要在对应系统环境分别打包。

---

## 合规边界（复述）

本软件不提供充值、支付、下单、出票、代购、提现、会员付费；不做预测、荐号、内部计划、稳赚承诺；不涉及赔率盘口与投注导流；不收录、不导流境外或香港彩票。所有统计为事后描述，每期开奖相互独立，历史频率、遗漏、冷热、形态均不代表未来概率。未满 18 周岁请勿使用。
