# LotteryLab v1.0.1 联网发布预案（断网冻结快照）

> 用途：本机当前直连 GitHub 被卡、代理尚未搭建。本文件把**已核实的事实、网址、附件校验值和待执行顺序**先冻结下来；等代理 / VPN 搭好后，照本文件顺序执行即可，或再让助手出逐步操作方案。
> 工程根目录：`F:\彩票网站`；以下命令均在该目录的 PowerShell 中执行。
> 合规前提：全程不出现预测、荐号、稳赚、代购、充值、返佣等表述；对外文案沿用固定免责段（见第 9 节）。

## 1. 当前冻结状态（2026-12-01 实测）

| 项 | 现状 |
|----|------|
| 版本号 | `1.0.1`（`package.json`、`package-lock.json` 根包、前端布局/设置页、发布文档已全部对齐） |
| 回归基线 | **311 项全绿**：core 51 / analyzer 168 / llm 39 / pick 53，0 失败（命令 `npm test`） |
| 署名笔名 | **弈博云天**（`LICENSE` 版权行、`package.json` author、README、应用内关于页、`index.html` meta、Git 提交身份名；邮箱不变） |
| 本地提交 | 工作区干净；相对 `origin/main` **ahead 3**，共 3 个未推送提交 |
| 未推送提交 | `5ba1cdd` 署名更名；`aa6b8a1` 归档旧规划文档并清备份；`c77f4b6` 版本升 1.0.1 并同步文档校验值 |
| 产物位置 | `release/`（已被 `.gitignore` 排除，不入库） |
| 代码签名 | 未签名；接入位预留 `CSC_LINK` / `CSC_KEY_PASSWORD`，打包日志显示签名跳过，符合预期 |

> 说明：`docs/release/GITHUB-RELEASE-GUIDE.md` 第 9 节是更早的断网快照，其中笔名「弈算天机」、提交次数等为旧值；**以本文件为准**。

## 2. 阻塞原因（实测结论）

- 本机常见代理端口（7890 / 7897 / 10809 / 10808 / 1080 / 8080 / 2080 / 7892 / 33210 / 10801）**均无监听**；系统代理 `ProxyEnable=0`（残留 `127.0.0.1:2080` 未启用）。
- 直连 GitHub：TCP 443 可探测到 `github.com` / `api.github.com` / `objects.githubusercontent.com`，但 TLS 握手卡死，`git ls-remote origin` 15 秒无响应。
- 结论：**需要先搭好代理或 VPN**（浏览器走系统代理 / 全局 / TUN 模式；命令行 git 需单独指代理，见第 5 节）。换手机热点等其他网络也可先试，偶尔能直连。

## 3. 网址清单（可直接复制）

| 用途 | 地址 |
|------|------|
| 仓库主页 | https://github.com/li2992193832-creator/lotterylab-workbench |
| 新建 Release | https://github.com/li2992193832-creator/lotterylab-workbench/releases/new |
| Release 列表 | https://github.com/li2992193832-creator/lotterylab-workbench/releases |
| 旧版 v1.0.0（对照格式） | https://github.com/li2992193832-creator/lotterylab-workbench/releases/tag/v1.0.0 |
| GitHub 登录 | https://github.com/login |
| git 远程地址（命令行用，不在浏览器打开） | https://github.com/li2992193832-creator/lotterylab-workbench.git |

## 4. 待上传附件清单（本地路径 + 校验值，已实测）

| 文件 | 本地路径 | 字节数 | 备注 |
|------|----------|--------|------|
| 安装包 | `F:\彩票网站\release\lotterylab-workbench-setup-1.0.1.exe` | 144,863,893 | NSIS 安装包，未签名 |
| 差分文件 | `F:\彩票网站\release\lotterylab-workbench-setup-1.0.1.exe.blockmap` | 151,719 | 增量更新差分 |
| 更新清单 | `F:\彩票网站\release\latest.yml` | 369 | 版本 / 文件名 / size / sha512 |
| 源码归档 | `F:\彩票网站\release\source-lotterylab-workbench-1.0.1.zip` | 1,608,286 | `git archive` 生成，127 条目，无 node_modules / dist / 产物 |

**安装包 SHA-512（与 `latest.yml` 一致）**

- Base64：`XscdaPCtbjOT27P8WsMMoaRSnrarpj6CJ9WIMZtYEUVDdpvgfHtVAOP/akJv1Y9+ZPu/NzmcvEIhNvFN0nKfpw==`
- HEX：`5ec71d68f0ad6e3393dbb3fc5ac30ca1a4529eb6aba63e8227d588319b58114543769be07c7b5500e3ff6a426fd58f7e64fbbf37399cbc422136f14dd2729fa7`

> `builder-debug.yml` 为打包调试日志，**不上传**。

## 5. 待执行步骤（代理搭好后按顺序）

### 5.1 打开代理 / VPN 并确认端口

- 启动代理客户端，切到系统代理 / 全局 / TUN 模式；记下软件显示的本地 HTTP 端口（常见 `7890`、`7897`、`10809`、`1080`）。
- 浏览器打开第 3 节任一网址，能正常登录即说明网页通路已通。

### 5.2 给 git 配置代理（端口换成客户端实际值，示例 7890）

```powershell
cd F:\彩票网站
git config --global http.proxy http://127.0.0.1:7890
git config --global https.proxy http://127.0.0.1:7890
```

### 5.3 先验证连通（只读，不改动远端）

```powershell
git ls-remote origin
```

- 能列出远端分支 / Tag 哈希，说明 git 通路已通；
- 仍超时或重置：检查代理端口、模式，或换网络后重试。

### 5.4 推送本地 3 个提交

```powershell
git push origin main
```

- 若弹出登录：用 GitHub 账号授权；若要求密码，填**个人访问令牌（PAT）**，不是登录密码。
- 推送后核对：`git status -sb` 应不再显示 `ahead 3`。

### 5.5 创建 v1.0.1 Release 并上传附件

1. 打开「新建 Release」页（第 3 节）；
2. **Tag**：填 `v1.0.1`，选择 **Create new tag on publish**；
3. **标题**：`LotteryLab 彩研工作台 v1.0.1`；
4. **正文**：从 `F:\彩票网站\docs\release\RELEASE-TEMPLATE.md` 复制（其中字节数、SHA-512 已是 1.0.1 新包实测值），填入本次更新说明；
5. 把第 4 节列出的 **4 个文件**拖入附件区（`latest.yml` 必须与 exe 放在同一个 Release）；
6. 确认未勾选 Prerelease / 草稿作为正式分发版本后，发布。

### 5.6 发布后核对

- [ ] Release 公开可访问，Tag 为 `v1.0.1`；
- [ ] 4 个附件均可下载，exe 文件名与 `latest.yml` 的 `path` 一致；
- [ ] 下载 exe 后用 `Get-FileHash -Algorithm SHA512` 复核，与第 4 节哈希一致；
- [ ] 仓库主页源码版本为 `1.0.1`，署名显示「弈博云天」；
- [ ] 已安装旧版本打开「检查更新」能识别到 1.0.1（自动更新生效条件：Release 公开、`latest.yml` 与 exe 同处一个 Release、文件名一致、本机版本更低）。

### 5.7 （可选）推送后解除 git 代理

```powershell
git config --global --unset http.proxy
git config --global --unset https.proxy
```

## 6. 外部遗留、暂不花钱的项

| 事项 | 现状 | 何时再办 |
|------|------|----------|
| 代码签名 | 未签名，接入位预留 `CSC_LINK` / `CSC_KEY_PASSWORD` | 需要消除 SmartScreen「未知发布者」警告时，再评估 SignPath 开源签名 / MSIX 商店 / 付费 OV，详见 `GITHUB-RELEASE-GUIDE.md` 第 6 节 |
| 自有域名 | `example.com` 占位，桌面端不依赖 | 做公开网页站点或自建更新服务器时再购买 |
| 注册商标 | 笔名仅为署名，不等同商标 | 需要法律保护名称时另行申请 |

## 7. 固定免责声明（软件内 / README / LICENSE / 模板 / 设置页逐字一致，对外渠道保留）

> LotteryLab 彩研工作台仅为公开数据学习、可视化研究与本地模拟体验的技术演示工具，不提供任何投注、售彩、代出票、资金交易、付费预测、号码推荐等服务。彩票属于随机概率游戏，每期开奖相互独立，历史频率、遗漏、冷热、形态均不代表未来概率。请理性对待，如需购买请到线下正规门店。未满 18 周岁请勿使用。

## 8. 备注

- 本机打包所需镜像 / 缓存均在 `F:/.tool-cache/`；若后续需重新打包，命令为 `npm run electron:build`（环境变量与镜像见 `GITHUB-RELEASE-GUIDE.md` 第 3 节）。
- 若重新打包，**必须重新核对** exe 字节数与 SHA-512，并回填 `RELEASE-TEMPLATE.md` 与本文件第 4 节，不可沿用旧哈希。
- 本软件仅接入 8 个国内公开彩种（双色球、大乐透、福彩3D、排列三、七乐彩、7星彩、快乐8、排列五），无境外 / 港澳 / 六合彩入口。
- **本次发布只涉及桌面端 1.0.1，不含任何演示性质的独立页面**：`star-map/`（3D 数据星象台单文件站）及 `tools/` 下配套的 3D 排障脚本（`build-star-map.mjs`、`_check-*.mjs`、`_probe.mjs`、`_shot3d.mjs`、`_syntax.mjs`、`_dump-sample.mjs`）仅为本机实验产物，已写入 `.gitignore`，不随本仓库提交或发布。
- 提交前建议顺序：先 `git add docs/release/PUBLISH-PLAN-1.0.1.md` 单独提交预案；展示面补全（README / CI / Issue 模板 / CHANGELOG / CONTRIBUTING）另起一次提交。两者都不改 `main` 上已推的 1.0.1 版本号。
