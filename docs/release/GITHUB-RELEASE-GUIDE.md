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
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin main
```

> 若本机 Git 未保存 GitHub 凭证，推送时会要求登录；建议用 GitHub 个人访问令牌（PAT）作为密码，或安装 Git Credential Manager 后浏览器授权。

## 5. 创建 Release 并上传安装包

1. 在仓库网页进入 **Releases → Draft a new release**；
2. **Tag** 填 `v1.0.0`（与 `package.json` 版本一致，前面加 `v`），选择 **Create new tag on publish**；
3. 标题用 `LotteryLab 彩研工作台 v1.0.0`，正文从 `docs/release/RELEASE-TEMPLATE.md` 复制，填入本次更新说明与固定免责段；
4. 把 `release/` 下的 **exe、blockmap、latest.yml** 三个文件一起拖入附件区（latest.yml 必须和 exe 在同一个 Release）；
5. 确认未勾选“Prerelease / 草稿”作为正式分发版本后，发布。

自动更新生效条件：Release 公开可访问；`latest.yml` 与 exe 同处一个 Release；exe 文件名与 `latest.yml` 记录一致；本机安装版本低于 Release 版本。

## 6. （可选）代码签名

当前未签名，安装时 Windows SmartScreen 可能提示“未知发布者”，点“仍要运行”即可，不影响功能。

正式分发前购买 OV / EV 代码签名证书后，打包时通过环境变量提供给 electron-builder（不要把证书写进仓库）：

```powershell
$env:CSC_LINK="C:\path\to\certificate.pfx"
$env:CSC_KEY_PASSWORD="证书密码"
npm run electron:build
```

- 证书 `.pfx` / `.key` / `.pem` 已在 `.gitignore` 忽略，切勿提交；
- 自签名证书只能走通签名流程，不能获得 SmartScreen 信任；
- EV 证书通常更快建立 SmartScreen 信誉，价格更高，按预算选择。

## 7. 其他平台分发口径

- **Gitee / GitCode / 等源码平台**：新建同内容仓库，推送源码即可；不需要上传安装包，README 与 `design-shots/` 截图随仓库展示。
- **程序员作品集平台（掘金 / 知乎 / 博客等）**：贴项目介绍（见 `docs/release/PLATFORM-PITCH.md`）、架构说明与截图，不放投注引导话术。
- 任何对外渠道都要保留固定免责声明，不使用“预测神器 / 必中 / 高概率号码 / 大师推荐”等禁用词。

## 8. 常见问题

- **检查更新提示失败 / 已是最新**：先核对 `publish.owner/repo` 是否真实、Release 是否公开、`latest.yml` 是否上传、版本号是否更高。
- **更新下载 404**：安装包文件名与 `latest.yml` 的 `path` 不一致，或 exe 未上传到同一 Release；重新打包并比对 `size` / `sha512`。
- **SmartScreen 拦截**：未签名程序的常规提示；购买并接入代码签名证书后可缓解。
- **本机数据是否会被提交**：不会。`server/data/`、用户目录知识库、`llm-config.json`、日志、证书均被忽略或落在本机用户目录。
