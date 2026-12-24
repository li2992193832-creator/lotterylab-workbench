# LotteryLab 彩研工作台

> 用 **Electron 45 + Vue 3** 做的桌面端公开数据研究工作台：本地 SQLite 知识库、历史事后统计、ECharts 可视化、离线纯随机模拟、SSE 流式 AI 解读、自动更新与 NSIS 打包分发。
> **只做研究与演示，不投注、不售彩、不预测、不荐号。**

[![CI](https://github.com/li2992193832-creator/lotterylab-workbench/actions/workflows/ci.yml/badge.svg)](https://github.com/li2992193832-creator/lotterylab-workbench/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](https://nodejs.org)
[![Electron](https://img.shields.io/badge/electron-45-47848F?logo=electron&logoColor=white)](https://www.electronjs.org)
[![Vue](https://img.shields.io/badge/vue-3.5-42b883?logo=vue.js&logoColor=white)](https://vuejs.org)
[![Tests](https://img.shields.io/badge/tests-386%20passing-brightgreen)](#九发布前测试清单)

**个人技术作品集** · [English](README.en.md) · [更新日志](CHANGELOG.md) · [部署文档](docs/DEPLOY-GUIDE.md) · [贡献指南](CONTRIBUTING.md)

<p align="center">
  <img src="design-shots/social-preview.png" alt="LotteryLab 彩研工作台：Electron 45 + Vue 3.5 桌面端，本地知识库、ECharts 可视化、SSE 流式 AI 解读" width="880">
</p>

> **数据仅供研究，体验纯属演示，理性对待彩票，请前往线下正规门店购买。**

> ⚠️ **免责声明（必读）**
>
> LotteryLab 彩研工作台仅为公开数据学习、可视化研究与本地模拟体验的技术演示工具，不提供任何投注、售彩、代出票、资金交易、付费预测、号码推荐等服务。彩票属于随机概率游戏，每期开奖相互独立，历史频率、遗漏、冷热、形态均不代表未来概率。请理性对待，如需购买请到线下正规门店。未满 18 周岁请勿使用。

---

## 一、项目定位

LotteryLab 是一个 **Electron 桌面端公开数据研究与可视化演示软件**，同时作为个人技术作品集，完整展示以下工程能力：桌面客户端开发、前端工程化、本地数据存储、数据可视化、自动更新机制、软件打包分发与 GitHub Release 发布链路。

软件只做四件事：浏览官方公开开奖公告的本地留存数据、对历史样本做事后统计与可视化、在本机进行纯随机组合的模拟体验、把上述能力打包成可安装的桌面客户端。

### 这个仓库能核验到什么

作为一个技术作品集，下面每一条都能直接打开代码核对，不是简历上的形容词：

| 能力 | 具体落点 | 可核验位置 |
|---|---|---|
| 桌面客户端 | Electron 45 主进程、`contextIsolation` + `sandbox` 隔离、IPC、窗口生命周期与退出清理 | `electron/main.cjs`、`electron/preload.cjs` |
| 前端工程化 | Vue 3.5 SFC + Vite 5.4 **双形态构建**（浏览器形态 / 相对路径渲染层）、路由级懒加载、Pinia 分层 | `vite.config.js`、`src/router/`、`src/stores/` |
| 本地数据层 | Node 内置 `node:sqlite` 建表、索引、增量写入，**零原生编译依赖** | `server/db.mjs` |
| 数据同步 | 多数据源适配器 + 全量/单类同步 + 失败降级 + 同步日志 | `server/sync.mjs`、`server/sources/` |
| 统计引擎 | 频次、遗漏、冷热、区间、尾数、和值等**纯函数**，独立可测 | `server/analyzer.mjs`、`shared/` |
| 可视化 | ECharts 5 按需注册，折线 / 柱状 / 饼图 + 热力矩阵 | `src/utils/`、`src/views/` |
| LLM 接入 | Provider 抽象、优先级自动降级、SSE 流式转发、合规提示词固化 | `server/llm/` |
| 自动更新 | electron-updater + GitHub Release 差分（blockmap） | `package.json` `build.publish` |
| 打包分发 | electron-builder → NSIS，自定义安装目录与快捷方式，产物 SHA-512 校验 | `package.json` `build` |
| 质量基线 | **386 项单测**，CI 每次推送与 PR 自动跑 | `tests/`、`.github/workflows/ci.yml` |

### 合规边界（本软件明确不包含）

- 不提供充值、支付、下单、出票、代购、代买、提现、会员付费、付费墙解锁；
- 不做预测、荐号、内部计划、稳赚承诺、提高中奖概率、大师推荐、精准号码；
- 不涉及黑彩、私彩、资金交易、赔率盘口、投注导流；
- 不收录、不导流任何境外或香港彩票。

界面、安装包、README、发布页与宣传截图均保持同一套免责口径，不使用易被误解为售彩、预测或赌博的文字与视觉元素。

## 二、功能概览

### 七个核心页面

| 路由 | 页面 | 说明 |
|------|------|------|
| `/dashboard` | 数据看板 | 知识库总览、各彩种留存期数 / 最新期 / 同步状态、快捷入口 |
| `/records` | 开奖记录 | 公开开奖公告留存查阅，按期号倒序、加载更多、CSV 导出 |
| `/trend` | 走势图表 | 和值、频次、奇偶、大小等历史分布折线 / 柱状 / 饼图可视化 |
| `/heatmap` | 热力统计 | 频次、遗漏、冷热、区间、尾数等事后统计与排序导出 |
| `/schemes` | 方案研究 | 基于本机统计权重的纯本地随机组合模拟演示，逐球展示权重依据，可复制 / 导出 |
| `/data` | 数据管理 | 各数据集状态、单类 / 全量同步、本地缓存与终端日志面板 |
| `/settings` | 系统设置 | 外观、数据、自动更新、关于、高级偏好，全部本地保存 |

另有 `/agreement` 用户协议、`/privacy` 隐私政策两个合规文档页。

### 接入的公开彩种（8 种）

| 彩种 | 规则口径 | 公开数据源 |
|------|----------|------------|
| 双色球 | 红球 33 选 6 · 蓝球 16 选 1 | 中国福彩官网 |
| 大乐透 | 前区 35 选 5 · 后区 12 选 2 | 中国体彩网 |
| 福彩 3D | 百 / 十 / 个位，每位 0-9 | 中国福彩官网 |
| 排列三 | 百 / 十 / 个位，每位 0-9 | 中国体彩网 |
| 七乐彩 | 基本号 30 选 7 · 特别号 1 个 | 中国福彩官网 |
| 7 星彩 | 前六位 0-9（可重复）· 特别号 0-14 | 中国体彩网 |
| 快乐 8 | 1-80 开出 20 个号码 | 中国福彩官网 |
| 排列五 | 五位数字，每位 0-9（可重复） | 省级体彩站历史开奖（备选） |

> 以上仅描述公开开奖信息的玩法规则与统计口径。历史开奖为公开信息统计，每期开奖相互独立，历史频率不代表未来概率。

### 其他能力

- **本地知识库**：公开历史开奖存入本机 SQLite；偏好、方案等存本地 JSON / localStorage；下载后离线可浏览与看图。
- **LLM 客观解读面板**：基于本机统计上下文做自然语言描述，系统提示词固化合规约束——不预测开奖、不推荐投注号码、不承诺中奖；密钥仅存本机。
- **语音交流**（v1.1.0）：AI 解读面板内置「语音输入」与「自动朗读」开关。识别走 Windows 自带中文引擎，离线、不联网、不上传音频；转写后可先改字再发送；对「双色球 / 大乐透 / 和值 / 遗漏 / 跨度」等术语做同音纠错。自动朗读默认关闭。
- **手机与远程**（v1.1.0）：后端监听局域网，同一 Wi-Fi 下的手机浏览器凭令牌打开只读页面（概览 / 问模型 / 最近开奖）；令牌可在设置页复制或一键重置，入口链接与二维码同页展示。
- **飞书机器人与消息推送**（v1.1.0）：飞书自建应用走长连接，不需要公网 IP 与内网穿透，单聊里发「状态」「记录 数据集名」或直接提问即可；安全边界固定为只读、只响应单聊、不执行任何系统命令。另支持企业微信群机器人、Server 酱、通用 Webhook 推送。
- **自动更新**：基于 electron-updater 与 GitHub Release，启动时检查版本，支持自动下载安装 / 仅提醒两档。
- **离线降级**：后端不可达时前端进入友好离线空态并提示，不暴露原始报错。

## 三、界面预览

> 九个界面统一排版成一张展示板，全部为本机运行实录，保留合规横幅与状态栏；界面仅用于公开数据学习与技术演示，不构成购彩建议。

<p align="center">
  <img src="design-shots/showcase-9pages.png" alt="九个界面总览：数据看板、开奖记录、走势图表、热力统计、方案研究、数据管理、系统设置、用户协议、隐私政策" width="880">
</p>

单页原图（1440×1024）在 [`design-shots/screenshots/`](design-shots/screenshots/)；展示板不是拼贴截图，而是由 `tools/make-showcase.py` 用真实截图做圆角、投影与排版合成，可本地复现：

```bash
pip install pillow
python tools/make-showcase.py
```

## 四、技术栈

| 层 | 技术 |
|----|------|
| 前端 | Vue 3.5 · Vite 5.4 · Pinia · Vue Router · Naive UI · ECharts 5 · Less |
| 本地后端 | Node.js（内置 `node:sqlite`，零原生依赖）· SSE 流式转发 |
| 桌面壳 | Electron 45 · electron-builder · electron-updater |
| 测试 | Node 内置测试运行器，core / analyzer / llm / pick 四组回归用例 |

## 五、目录结构

```
.
├─ electron/                 # 主进程、预加载脚本、开发启动器
├─ server/                   # 本地知识库后端：同步 / 存储 / 统计 / LLM 适配层
│  ├─ index.mjs api.mjs sync.mjs analyzer.mjs db.mjs http.mjs
│  ├─ llm/                   # Provider 配置、调度、合规提示词
│  └─ sources/               # 各公开数据源适配器
├─ shared/registry.mjs       # 彩种规则与数据源注册表（前后端共享）
├─ src/
│  ├─ views/                 # 七个核心页面 + 合规文档页
│  ├─ components/ll/         # Ll 前缀全局组件
│  ├─ components/layout/      # 五层骨架布局
│  ├─ stores/                # Pinia：偏好 / 知识库 / LLM
│  ├─ api/                   # 本地后端 API 封装
│  ├─ utils/                 # 导出、图表、随机模拟等纯函数
│  ├─ styles/                # 设计令牌与动效
│  └─ main.js App.vue router/
├─ tests/                    # 主基线回归（core / analyzer / llm / pick / remote）
├─ build/                    # 应用图标
├─ docs/                     # 品牌规范与落地规划
├─ release/                  # 打包产物（不入库）
└─ package.json
```

## 六、本地开发

环境要求：**Node.js ≥ 22**（本地后端依赖内置 `node:sqlite`，低于该版本无法启动 server；本项目在 v22.23.2 上验证）；打包 Windows 客户端无需额外原生工具链。

```bash
npm install            # 安装依赖（可用 npmmirror 加速）

# 方式一：浏览器形态开发
npm run server         # 终端 1：本地后端 127.0.0.1:3001（启动自动同步）
npm run dev            # 终端 2：前端 http://localhost:3000（/api 代理到后端）

# 方式二：Electron 客户端开发
npm run electron:dev

# 测试
npm test               # 全量回归（core / analyzer / llm / pick / remote）

# 构建
npm run build          # Web 静态产物 → dist/
npm run build:electron # 客户端渲染层构建（相对路径 + 本地 API 基址）
npm run electron:build # 打包 Windows NSIS 安装包 → release/
```

### Windows 打包镜像

国内网络下打包建议先设置 Electron 二进制镜像，避免直连 GitHub 下载超时：

```powershell
$env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
```

### 客户端数据位置

Electron 启动时把知识库 SQLite 与 LLM 配置重定向到系统用户目录（`app.getPath('userData')`），不写安装目录。卸载后如需清空数据，删除对应用户目录下的知识库数据库与 LLM 配置文件即可。

## 七、自动更新与发布

- 版本号采用语义化版本（SemVer）。
- 打包后由 electron-updater 从 GitHub Release 拉取最新版本；`publish` 配置为仓库 `li2992193832-creator/lotterylab-workbench`。
- 建仓、推送、发 Release、上传安装包与更新校验的完整步骤见 [`docs/release/GITHUB-RELEASE-GUIDE.md`](docs/release/GITHUB-RELEASE-GUIDE.md)。
- 普通用户安装使用、从源码部署运行、打包出包的一步一步操作见 [`docs/DEPLOY-GUIDE.md`](docs/DEPLOY-GUIDE.md)。
- 更新策略分两档：后台静默下载完成后提示重启；或仅在检测到新版本时提醒。
- 更新包内不加入任何合规红线功能。

### 代码签名

当前未配置代码签名证书，打包阶段跳过签名；首次安装或运行时 Windows / SmartScreen 可能提示「未知发布者」，这是未签名程序的常规提示，不代表软件有风险。受信任根的代码签名证书没有免费 OV/EV；可选路径包括：开源项目经 SignPath Foundation 审核获得免费 OV 级签名、或将产物改为 MSIX 上架 Microsoft Store 由商店免费重签名、以及付费购买传统 OV 证书（EV 自 2024 年起与 OV 同样需积累信誉，不再即时绕过 SmartScreen）。付费证书通过 `CSC_LINK` 与 `CSC_KEY_PASSWORD` 提供给 electron-builder；证书文件已在 `.gitignore` 忽略，切勿提交仓库。各路径前提、费用与限制详见 [`docs/release/GITHUB-RELEASE-GUIDE.md`](docs/release/GITHUB-RELEASE-GUIDE.md) 第 6 节。

## 八、LLM 接入说明

- **本地 Ollama**：默认 Provider，地址 `http://127.0.0.1:11434`，模型名填本机已拉取的标签。
- **内置 10 个模板**：本机 Ollama、魔芋中转、MiniMax、DeepSeek、智谱 GLM、OpenAI、通义千问、Kimi、硅基流动、Gemini；设置页「快速添加」选平台即自动填好接口地址与模型名，只需粘 API Key。云端模板默认禁用，未填 Key 不进候选链，本地优先策略不受影响。
- **OpenAI 兼容云端**：可新增自定义 Provider，填写 baseURL、API Key、模型名。
- 在「AI 解读」面板的模型配置中增删改、测试连通、拉取远端模型列表、切换默认模型；**密钥仅存本机，不上传服务器**。
- 对话走 SSE 流式逐字输出；当前模型不可用时按优先级自动降级到下一个可用 Provider，面板标注实际使用的模型。
- 系统提示词固化合规约束：只做历史统计的客观解读，不预测开奖、不推荐投注号码、不承诺中奖。

## 九、发布前测试清单

1. 软件能否正常启动；
2. 七个页面是否加载正常；
3. 数据同步是否正常；
4. 离线模式是否可用；
5. 自动更新检查是否正常（含两档模式）；
6. 各导出功能（图片 / CSV / 方案 / 日志）是否正常；
7. 免责声明是否在所有要求位置正常显示；
8. 清空缓存、重置设置等危险操作是否有二次确认；
9. 偏好持久化：重启后主题、侧栏、上次页面是否恢复；
10. 空数据 / 异常 / 同步失败态是否显示友好界面。

## 十、合规与许可

- 用户协议见应用内 `/agreement`，隐私政策见 `/privacy`。
- 本软件仅用于公开数据学习、可视化研究与本地模拟体验，不构成任何购彩建议或投资参考。
- 开源许可证：MIT（见 `LICENSE`）；署名：弈博云天；许可证不豁免上述合规免责口径。
- 旧版会员、命理、足球、神谕等已下线模块仅在本机 `src/legacy/` 目录留底，不参与打包、不挂载路由，并已在 `.gitignore` 中排除、不随公开仓库发布；对应历史回归 `tests/legacy.test.mjs` 同样不入库、不纳入主基线 `npm test`。

## 十一、联系与协作

- **作者**：弈博云天（个人开发者）
- **可承接方向**：Electron / Vue 桌面客户端、数据可视化看板、本地数据工具与离线应用、Electron 打包分发与自动更新链路、前端工程化改造
- **联系方式**：通过本仓库 Issue 或 GitHub 主页联系；商用合作、定制开发、代码评审欢迎直接沟通
- **二次使用**：遵循 MIT 许可，保留原作者署名与本节合规免责口径即可；如需闭源商用，请先联系作者确认授权范围

---

> 如需购买彩票，请前往线下正规门店；未满 18 周岁请勿使用本软件。
