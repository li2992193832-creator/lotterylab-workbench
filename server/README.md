# 知识库后端（本地 Node 服务，零原生编译依赖）

## 定位

留存**官方公开开奖公告**到本地 SQLite 知识库，并提供多维统计分析 API。
本服务只做历史信息留存与事后统计，**不预测开奖、不销售/代购彩票、不提供购彩建议**。

## 技术栈

- Node.js **≥ 22**（本机验证 v22.23.2；`node:sqlite` 自 Node 22 起内置，18 / 20 不可用）
- 内置 `node:http` 提供 REST 接口；内置 `node:sqlite` 本地存储（无 npm 原生依赖）
- 数据源：
  - 福彩官网 `cwl.gov.cn`：双色球 ssq、福彩3D 3d、七乐彩 qlc、快乐8 kl8
  - 体彩官网 `webapi.sporttery.cn`：大乐透 85、排列三 35、7星彩 04
  - 第三方省级体彩站 HTML 备选：排列五 plw（官方历史接口无对应 gameNo；页面改版需调整解析）
  - 边界说明：东方6+1 为浙江地方玩法，全国接口不提供，暂不纳入

## 启动

```bash
# 1. 启动后端（默认 127.0.0.1:3001，启动时自动全量同步一次）
npm run server

# 2. 另开终端启动前端开发服务器（Vite 已把 /api 代理到 3001）
npm run dev
```

### 环境变量

| 变量 | 默认 | 说明 |
|------|------|------|
| `XC_PORT` | `3001` | 后端监听端口 |
| `XC_HOST` | `127.0.0.1` | 监听地址 |
| `XC_SYNC_ON_START` | `1` | 启动时是否先同步一次，`0` 关闭 |
| `XC_SYNC_INTERVAL_MIN` | `30` | 定时同步间隔（分钟），`0` 关闭 |
| `XC_DB_PATH` | `server/data/knowledge.db` | 知识库 SQLite 文件路径（Electron 下重定向到用户目录） |
| `XC_LLM_CONFIG_PATH` | `server/data/llm-config.json` | 大模型 Provider 配置文件路径 |

## 目录

```
server/
├─ index.mjs          # 启动入口：HTTP 服务 + 启动同步 + 定时同步
├─ api.mjs            # REST 路由与统一响应信封
├─ sync.mjs          # 同步编排：拉取 → 规则校验 → 幂等入库 → 日志
├─ analyzer.mjs       # 多维统计分析引擎（纯函数，可独立单测）
├─ db.mjs             # node:sqlite 存储层（明细 / 同步日志 / 元信息）
├─ http.mjs           # 带超时与浏览器请求头的 GET JSON 工具
├─ llm/
│  ├─ config.mjs      # 大模型 Provider 本地配置读写（JSON 落盘）
│  ├─ providers.mjs    # Ollama / OpenAI 兼容协议适配、请求体构造与流式解析
│  ├─ router.mjs       # 候选顺序编排与失败自动降级
│  └─ prompt.mjs      # 合规系统提示词 + 统计上下文组装
├─ sources/
│  ├─ cwl.mjs         # 福彩适配器
│  ├─ sporttery.mjs   # 体彩适配器
│  └─ plw.mjs         # 排列五省级站 HTML 备选适配器
└─ data/              # 运行时生成的 SQLite / 配置文件（已 gitignore）
shared/registry.mjs   # 彩种规则与数据源注册表（前后端共享）
```

## API 契约

统一信封：`{ "code": 200, "msg": "ok", "data": {} }`

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/health` | 健康检查 |
| GET | `/api/types` | 彩种目录 + 各彩种留存期数 / 最新一期 / 最近同步 |
| GET | `/api/knowledge/status` | 知识库总览（总期数、分彩种计数、最新期、同步日志） |
| GET | `/api/draws?type=&limit=&offset=` | 历史开奖明细（新→旧） |
| GET | `/api/stats?type=&window=` | 多维统计分析；`window=0` 全部，否则取最近 N 期 |
| POST | `/api/sync?type=` | 手动同步单个彩种 |
| POST | `/api/sync/all` | 手动同步全部已接入彩种 |

### 大模型接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/llm/providers` | 读取 Provider 配置（默认本地 Ollama） |
| POST | `/api/llm/providers` | 新增/更新 Provider（body: key/name/type/baseURL/apiKey/model/temperature） |
| DELETE | `/api/llm/providers?key=` | 删除 Provider |
| POST | `/api/llm/default` | 设为默认 Provider（body: `{ key }`） |
| GET | `/api/llm/models?provider=` | 拉取该 Provider 可用模型列表（连通性测试） |
| POST | `/api/llm/test` | 测试连通；可传已存 `provider` 或未保存 `providerConfig` |
| POST | `/api/llm/chat` | 对话补全；body: `{ provider?, messages, typeKey?, window?, stream? }`，服务端按知识库重组统计上下文。`stream` 非 `false` 时返回 SSE 流（`data: {delta}` 增量帧 + `data: {done, content, model, provider}` 完成帧） |

- **协议类型**：`ollama`（本机 Ollama 原生接口）、`openai`（OpenAI 兼容，DeepSeek/MiniMax/通义/智谱等）。
- **自动降级**：候选顺序为指定/默认优先，其余启用项按本机 Ollama 在前、云端在后排序；当前 Provider 连接失败时自动切下一个可用项，响应携带实际使用的 `provider`/`model`；已开始流式输出后不再中途切换。
- **配置落盘**：`XC_LLM_CONFIG_PATH` 指定的 JSON 文件（Electron 下重定向到用户目录）；API Key 仅存本机，不写日志、不上传服务器。
- **合规提示词**：系统消息固化「不预测开奖、不推荐投注、不承诺中奖」；上下文由服务端基于知识库重新统计，不采信前端传入数据。

### 统计指标口径

- **频次 / 频率**：号码在样本期内出现次数与出现率。
- **理论概率**：乐透型 = 注数 / 号码域；数字三型每位 = 1/10。用于对照观测偏差。
- **遗漏**：当前遗漏（距最近一次出现的期数）、历史最大遗漏、平均间隔。
- **形态**：奇偶比、大小比、和值（均值/区间分布）、跨度、三区间分布、尾数分布、与上期重号、连号。
- **冷热分级**：观测频率相对理论概率 ≥1.15 倍为热号，≤0.85 倍为冷号，其余温号。

## 数据一致性与校验

- 入库前按注册表规则校验：注数、号码区间、唯一性；不合规记录跳过并记入日志。
- `(type_key, issue)` 唯一约束，重复同步幂等不重复入库。
- 同步日志保留每次拉取/新增/跳过数量与状态，便于排查数据源异常。

## 合规边界

- 仅采集**公开开奖公告**，不触碰任何账户、支付、代购环节。
- 所有统计为事后描述；随机事件相互独立，历史频率/遗漏/冷热**不代表未来概率**。
- 前端页面与接口响应均标注免责声明；未成年人禁止使用。

## 测试

```bash
npm run test:analyzer   # 分析引擎 + 位型分布 + 入库幂等性单测（168 项）
npm run test:llm        # 大模型配置 / 提示词 / 请求体 / 优先级与降级顺序单测（39 项）
npm run test:pick       # 大数据加权选号评分/形态/位型/重号连号引导纯函数单测（53 项）
npm test                # 核心回归 + 分析引擎 + LLM 适配层 + 选号纯函数全部测试
```

> `shared/pick.mjs` 为前后端共享的选号纯函数：热号偏重 / 冷热混合 / 冷号回补三种权重模式，
> 综合频次、遗漏、分层、偏差、尾数/区间热度并按历史高频奇偶/大小比例软引导，
> 输出仅为本地加权随机的娱乐演示，不预测开奖、不构成购彩建议。
