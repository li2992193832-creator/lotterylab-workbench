# GitHub 仓库与 Release 发布操作指南

> 适用对象：本机 Windows 开发环境。本文为可照做的纯文本步骤；所有命令在项目根目录 `F:\彩票网站` 下执行。
> 合规前提：发布文案、截图、安装包均不得出现预测、荐号、稳赚、代购、充值、返佣等表述，统一使用 README 与 `docs/release/RELEASE-TEMPLATE.md` 中的固定免责段。

## 0. 产物与角色先分清

- **源码仓库**：存工程代码，供他人查阅、构建、二次开发；不含 `node_modules/`、`dist/`、`release/`、本机数据库与证书（已在 `.gitignore` 排除）。
- **GitHub Release**：在某个 Tag 下挂出**可下载的安装包**，桌面端自动更新从这里取 `latest.yml` 与安装包。
- **当前只打了 Windows NSIS 安装包**；macOS / Linux 安装包需要对应系统环境分别打包。

## 1. 准备真实仓库信息

先在 GitHub 网页端新建一个**空仓库**（不要勾选初始化 README / .gitignore / LICENSE，避免与本地冲突）。
记下两项，后面要填进配置：

- `owner`：你的 GitHub 用户名（或组织名）
- `repo`：仓库名，例如 `lotterylab-workbench`

## 2. 替换自动更新仓库占位

打开 `package.json`，找到 `build.publish`，把占位值改成第 1 步的真实信息：

```json
"publish": [
  {
    "provider": "github",
    "owner": "你的用户名",
    "repo": "你的仓库名",
    "releaseType": "release"
  }
]
```

> 占位不改的话，桌面端“检查更新”会去不存在的仓库拉清单，表现为“当前已是最新版本 / 检查失败”，属正常现象。

## 3. 本地构建安装包

国内网络建议先设置 Electron 二进制镜像（PowerShell）：

```powershell
$env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
```

依次执行：

```powershell
npm install
npm test                 # 主基线回归全绿后再打包
npm run build:electron   # 构建客户端渲染层
npm run electron:build   # 打包 NSIS 安装包到 release/
```

`release/` 下应得到：

| 文件 | 用途 |
|------|------|
| `lotterylab-workbench-setup-<version>.exe` | Windows 安装包 |
| `lotterylab-workbench-setup-<version>.exe.blockmap` | 增量更新差分文件 |
| `latest.yml` | 更新清单（版本号、下载文件名、大小、sha512） |

### 发布前校验

- `latest.yml` 里的 `url` / `path` / `size` / `sha512` 必须与磁盘上的 exe 完全一致；
- 安装包文件名与 `latest.yml` 中的 `path` 一致，否则更新下载会 404；
- 版本号（`package.json` 的 `version`）必须高于已发布版本，否则已安装用户不会收到更新提示。

## 4. 提交源码并推送

仓库已在本机 `git init`（分支 `main`）。首次提交并关联远程：

```powershell
git add .
git commit -m "chore: LotteryLab 彩研工作台 v1.0.0 初始提交"
git branch -M main
git remote add origin https://github.com/li2992193832-creator/lotterylab-workbench.git
git push -u origin main
```

> 若本机 Git 未保存 GitHub 凭证，推送时会要求登录；建议用 GitHub 个人访问令牌（PAT）作为密码，或安装 Git Credential Manager 后浏览器授权。

## 5. 创建 Release 并上传安装包

1. 在仓库网页进入 **Releases → Draft a new release**；
2. **Tag** 填 `v1.0.1`（与 `package.json` 版本一致，前面加 `v`），选择 **Create new tag on publish**；
3. 标题用 `LotteryLab 彩研工作台 v1.0.1`，正文从 `docs/release/RELEASE-TEMPLATE.md` 复制，填入本次更新说明与固定免责段；
4. 把 `release/` 下的 **exe、blockmap、latest.yml** 三个文件一起拖入附件区（latest.yml 必须和 exe 在同一个 Release）；
5. 确认未勾选“Prerelease / 草稿”作为正式分发版本后，发布。

自动更新生效条件：Release 公开可访问；`latest.yml` 与 exe 同处一个 Release；exe 文件名与 `latest.yml` 记录一致；本机安装版本低于 Release 版本。

## 6. 代码签名：路径对比与接入位

### 6.1 当前状态

当前安装包**未签名**。首次下载安装时 Windows SmartScreen 可能提示“未知发布者”，点“仍要运行 / 仍要安装”即可，不影响功能；同一发布者持续发布后，信誉会逐步积累。

### 6.2 各签名路径对比（2026-11 核实口径）

| 路径 | 费用 | 适用前提 | SmartScreen 表现 | 备注 |
|------|------|----------|------------------|------|
| 不签名（当前） | 免费 | GitHub Release 直接发 EXE | 首次可能弹未知发布者，可手动放行 | 作品集 / 自用 / 小范围分发够用 |
| SignPath Foundation 开源免费签名 | 证书免费 | 项目须 OSI 开源协议、无专有代码、活跃维护、已发布、有公开文档与可验证信誉；走托管 CI 流水线 | OV 级签名，信誉逐步积累 | 证书签发给 SignPath 基金会，发布者署名显示基金会而非本人/公司；需审核，不保证通过；题材敏感可能被问询 |
| Microsoft Store（MSIX 包） | 开发者账号免费；商店免费重签名 | 产物须改为 **MSIX 包**提交；通过商店审核；年龄分级与隐私声明齐备 | 商店内安装无警告 | 商店**不对 MSI/EXE 安装包重签名**；商店外直接下载的包仍需自签；题材沾彩票，描述页须写清无投注/出票/奖金，存在审核不确定性 |
| 传统 OV 代码签名证书 | 付费，约 ¥2880–4888/年 | 营业执照等组织材料；私钥须存 HSM / USB 硬件令牌 | 新文件仍需积累信誉，并非签完即免警告 | 渠道：DigiCert / Sectigo / GlobalSign 代理、国产 CA（沃通、数安时代等） |
| EV 代码签名证书 | 付费，约 ¥4580–7950/年 | 组织材料 + 硬件令牌 | **2024 年起与 OV 相同，不再能即时绕过 SmartScreen**，不建议仅为消警告购买 | 主要用于内核驱动 / WHQL 等强场景 |
| 自签名证书 | 免费 | 仅本机开发测试 | 公开用户机器默认不信任，会被强拦截，**不能用于公开分发** | 排除 |
| Azure Artifact Signing（原 Trusted Signing） | 约 $9.99/月 | 个人仅限美加，组织仅限美加欧英 | — | **中国大陆不可用，排除** |

> 结论：受信任根的代码签名证书**没有免费 OV/EV**；Let's Encrypt 等免费 CA 只发网站 SSL，不发代码签名证书。营业执照只是付费证书的申请材料门槛，不等于免费发证。

### 6.3 付费证书接入位（预留，未写空字段）

将来购买 OV 证书后，打包时通过环境变量提供给 electron-builder（证书文件不进仓库）：

```powershell
$env:CSC_LINK="C:\path\to\certificate.pfx"
$env:CSC_KEY_PASSWORD="证书密码"
npm run electron:build
```

- 证书 `.pfx` / `.key` / `.pem` 已在 `.gitignore` 忽略，切勿提交；
- 若走 SignPath 流水线签名，由其 CI 环境注入证书，本机不持有 `.pfx`。

### 6.4 免费路线前置准备清单

**SignPath 开源签名（仓库公开后再申请）**
1. 仓库已公开在 GitHub，README / 功能说明 / 截图齐备（当前 MIT 协议满足 OSI 要求）；
2. 项目有基础可验证信誉（提交历史、Release 记录、Star / 下载痕迹），全新空仓库直接申请易被拒；
3. 申请前确认打包流程可接入 GitHub Actions 签名流水线；
4. 接受安装包发布者显示为 SignPath Foundation。

**Microsoft Store（MSIX 路线，需单独评估）**
1. electron-builder 增加 `msix` target 与商店清单（应用名、发布者、年龄分级、隐私声明 URL）；
2. 注册免费开发者账号（有营业执照可开公司账号，以实体名发布）；
3. 提交描述页明确：纯公开数据研究演示，无投注、无出票、无支付、无奖金、无导流；
4. 先确认目标市场政策：现实赌博交易类应用在中国市场受限；本工具不处理任何交易，仍需以审核结论为准。

## 7. 其他平台分发口径

- **Gitee / GitCode / 等源码平台**：新建同内容仓库，推送源码即可；不需要上传安装包，README 与 `design-shots/` 截图随仓库展示。
- **程序员作品集平台（掘金 / 知乎 / 博客等）**：贴项目介绍（见 `docs/release/PLATFORM-PITCH.md`）、架构说明与截图，不放投注引导话术。
- 任何对外渠道都要保留固定免责声明，不使用“预测神器 / 必中 / 高概率号码 / 大师推荐”等禁用词。

## 8. 常见问题

- **检查更新提示失败 / 已是最新**：先核对 `publish.owner/repo` 是否真实、Release 是否公开、`latest.yml` 是否上传、版本号是否更高。
- **更新下载 404**：安装包文件名与 `latest.yml` 的 `path` 不一致，或 exe 未上传到同一 Release；重新打包并比对 `size` / `sha512`。
- **SmartScreen 拦截**：未签名程序的常规提示；购买并接入代码签名证书后可缓解。
- **本机数据是否会被提交**：不会。`server/data/`、用户目录知识库、`llm-config.json`、日志、证书均被忽略或落在本机用户目录。

## 9. 断网期间本地就绪状态（连上代理后照此顺序）

> 当前本机未连外网 / 代理，GitHub 建仓与推送暂时无法进行。以下为本地已就绪项与待联网执行项，连上代理后按顺序做即可。

### 9.1 本地已完成（无需再动）

- 仓库已 `git init`，分支 `main`，共 3 次提交，工作区干净；
- 主基线回归 **311 项全绿**（core 51 / analyzer 168 / llm 39 / pick 53）；
- 已打包未签名 NSIS 安装包、blockmap、`latest.yml` 位于 `release/`（不入库）；
- 署名已统一为笔名 **弈算天机**：`LICENSE` 版权行、`package.json` author、README 许可段、应用内关于页、JSON-LD；本地 Git 提交身份名同步为该笔名，邮箱保留谷歌邮箱；
- 合规剥离完成：会员 / 支付 / 命理 / 足球 / 神谕 / 境外彩票入口均不在现行打包与路由内。

### 9.2 待联网执行项（按顺序）

1. **建仓**：登录 GitHub，新建**空仓库** `lotterylab-workbench`（不勾选初始化 README / .gitignore / LICENSE），归属账号 `li2992193832-creator`。
2. **仓库占位（本地已替换）**：`package.json` 的 `build.publish` 与 `src/components/layout/LlLayout.vue` 的 `repoUrl` 已填为 `li2992193832-creator/lotterylab-workbench`；`appId`、产品名、安装包文件名等技术标识保持不变。
3. **重新打包**：占位替换后重新打包，让产物内 `app-update.yml` 与 `latest.yml` 按新仓库生成（命令见第 3 节）。
4. **推送源码**：
   ```powershell
   git remote add origin https://github.com/li2992193832-creator/lotterylab-workbench.git
   git push -u origin main
   ```
5. **发 Release**：按第 5 节建 `v1.0.1` Release，上传 exe、blockmap、`latest.yml` 三个文件，正文用 `RELEASE-TEMPLATE.md`。

### 9.3 尚未决策、暂不花钱的项

| 事项 | 现状 | 何时再办 |
|------|------|----------|
| 代码签名 | 未签名，接入位预留 `CSC_LINK` / `CSC_KEY_PASSWORD` | 需要消除 SmartScreen 警告时再评估 SignPath / MSIX 商店 / 付费 OV，见第 6 节 |
| 自有域名 | `example.com` 占位，桌面端不依赖 | 做公开网页站点或自建更新服务器时再买 |
| GitHub 仓库 | 已填 `li2992193832-creator/lotterylab-workbench` | 建仓推送后核对远程地址一致 |
| 注册商标 | 笔名仅为署名，不等同商标 | 需要法律保护名称时另行申请商标 |
