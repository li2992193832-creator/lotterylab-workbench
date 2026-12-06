# 安全策略

## 报告安全问题

请**不要**通过公开 Issue 报告安全漏洞。可用 GitHub 的 [私密漏洞报告](https://github.com/li2992193832-creator/lotterylab-workbench/security/advisories/new) 功能，或直接联系仓库作者。

请在报告中包含：影响范围、复现步骤、受影响的版本号，以及你认为的严重程度。

## 本项目的安全边界

| 项 | 说明 |
|---|---|
| 网络监听 | 本地后端只监听 `127.0.0.1`，不对局域网或公网暴露 |
| 密钥存储 | LLM API Key 仅存本机（`%APPDATA%\LotteryLab 彩研工作台\llm-config.json`），不上传任何服务器 |
| 数据存储 | 全部本地（SQLite + JSON / localStorage），无账号体系、无遥测 |
| 渲染层隔离 | Electron 开启上下文隔离，渲染层不直接持有 Node 能力 |
| 外部依赖 | 第三方数据源仅为公开开奖公告的只读抓取 |

## 已知限制

- 安装包当前**未做代码签名**，Windows SmartScreen 会提示「未知发布者」，这是签名缺失而非安全缺陷。
- 自动更新走 GitHub Release，首次运行需要能访问 GitHub。

## 不在范围内的

- 与本项目合规边界相关的产品需求（投注、代购、预测、荐号）不属于安全问题，会被直接关闭。
