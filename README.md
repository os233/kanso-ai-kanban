# Kanso · AI 原生任务与项目看板

> 仓库名：`kanso-ai-kanban` · 品牌名：Kanso

一个极简风格、开箱即跑的 AI 原生任务与项目看板（Linear + Notion 轻量版）。  
Next.js App Router + TypeScript + Tailwind CSS + 本地 SQLite + 标准 OpenAI SDK，单命令启动，数据完全落在本机。

## 功能一览

- **任务看板**：待办 / 进行中 / 已完成三列，基于 `@hello-pangea/dnd` 拖拽跨列改变状态；支持新建、右侧抽屉编辑（标题、Markdown 描述、优先级、状态）与删除；顶部支持关键词搜索（标题 + 描述）与优先级筛选。
- **文档与纪要**：左侧列表按「会议纪要 / 周报 / 普通文档」分类筛选，右侧 Markdown 编辑器 + 实时预览（编辑 / 分屏 / 预览三种模式，GFM 表格与任务清单）。
- **AI 纪要转任务**：看板顶部和文档编辑页都有「AI 拆解任务」；输入会议纪要或杂乱想法，模型返回严格 JSON，弹窗内可勾选、改标题/简述/优先级、删除条目，一键批量写入看板「待办」列。
- **AI 一键周报**：读取最近 7 个自然日内更新或完成的任务，生成结构化 Markdown 周报（本周已完成 / 进行中 / 待推进与风险），自动保存到文档模块的「周报」分类并跳转打开。
- **AI 配置**：左下角设置图标打开配置弹窗，填写 `API Base URL`、`API Key`、`Model Name`；内置 DeepSeek / OpenAI / Ollama 预设，可先「测试连接」再保存，配置持久化在本机 SQLite。
- **体验细节**：默认深色主题并可切换浅色、主题持久化；移动端适配；Toast 提示；未保存修改确认；切换模块前自动保存文档；⌘/Ctrl + S 保存文档，⌘/Ctrl + Enter 提交。

## 快速开始

环境要求：**Node.js ≥ 20.9**（推荐 22 LTS）与 npm。

```bash
npm install
npm run dev
```

打开 <http://localhost:3000>。首次启动会自动创建 `data/kanban.db`、初始化三张表，并写入 **5 条示例任务**（覆盖三种状态与四种优先级）和 **1 篇示例会议纪要**。

其他命令：

```bash
npm run build      # 生产构建
npm run start      # 启动生产服务（默认 http://localhost:3000）
npm run typecheck  # TypeScript 类型检查（tsc --noEmit）
npm run dev -- -p 3001   # 端口被占用时指定端口
```

> 想重置示例数据：停止服务后删除 `data/kanban.db`（以及同目录下的 `-wal` / `-shm` 文件），再次启动即可重新初始化。
> 可选环境变量 `DATABASE_PATH` 可指定 SQLite 文件位置，默认 `data/kanban.db`。

## 配置 AI

1. 点击左下角 **设置** 图标（或侧边栏底部「AI 引擎」卡片）。
2. 选择预设或手动填写：

   | 服务 | API Base URL | Model Name 示例 | API Key |
   | --- | --- | --- | --- |
   | DeepSeek | `https://api.deepseek.com` | `deepseek-chat` / `deepseek-reasoner` | 必填 |
   | OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` 等 Chat 模型 | 必填 |
   | Ollama 本地 | `http://localhost:11434/v1` | `qwen2.5:7b` 等 | 本地地址可留空 |

3. 点击 **测试连接**：会使用**当前表单内容**、无需先保存，真实发起一次 Chat Completions 请求，并显示延迟与模型回复。
4. 点击 **保存配置**：写入本机 SQLite，侧边栏「AI 引擎」显示当前模型。

说明：

- Base URL 会自动去掉末尾 `/`，并容错移除误填的 `/chat/completions` 后缀。
- 仅 `localhost`、`127.0.0.1`、`::1` 等本地地址允许 API Key 为空（请求时使用占位 Key）；云端地址必须填写 Key，前后端都会校验。
- 若模型不支持 `temperature` / `max_tokens`（部分新模型），后端会自动去掉这两个可选参数重试一次。
- 配置以明文保存在本机 `data/kanban.db` 的 `settings` 表中，本应用定位为本地单用户工具，请勿直接暴露到公网。

## 目录结构

```text
.
├─ data/                              # SQLite 数据目录（kanban.db 首次启动自动生成，已 gitignore）
├─ src/
│  ├─ app/
│  │  ├─ api/
│  │  │  ├─ tasks/route.ts            # GET 列表 / POST 新建
│  │  │  ├─ tasks/[id]/route.ts       # PATCH 更新 / DELETE 删除
│  │  │  ├─ tasks/batch/route.ts      # POST 批量写入待办（AI 拆解结果）
│  │  │  ├─ docs/route.ts             # GET 列表 / POST 新建
│  │  │  ├─ docs/[id]/route.ts        # PATCH 更新 / DELETE 删除
│  │  │  ├─ settings/route.ts         # GET / PUT 读取与保存 AI 配置
│  │  │  ├─ ai/test/route.ts          # 测试连接
│  │  │  ├─ ai/split-tasks/route.ts   # 纪要转任务
│  │  │  └─ ai/weekly-report/route.ts # 生成周报并入库
│  │  ├─ error.tsx                    # 页面级错误兜底
│  │  ├─ globals.css                  # 设计变量（深/浅色）、Markdown 与基础样式
│  │  ├─ layout.tsx                   # 根布局、默认深色主题、首屏防闪烁脚本
│  │  └─ page.tsx                     # 服务端读取 SQLite 后交给 Workspace
│  ├─ components/
│  │  ├─ kanban/
│  │  │  ├─ kanban-board.tsx          # 拖拽看板、搜索、筛选、卡片
│  │  │  ├─ task-drawer.tsx           # 任务新建 / 编辑 / 删除抽屉
│  │  │  └─ board-skeleton.tsx        # 看板加载骨架
│  │  ├─ docs/
│  │  │  ├─ docs-view.tsx             # 文档列表、类型筛选、编辑保存、删除
│  │  │  └─ markdown-preview.tsx      # react-markdown + remark-gfm 预览
│  │  ├─ modals/
│  │  │  ├─ settings-modal.tsx        # AI 配置弹窗
│  │  │  └─ split-tasks-modal.tsx     # AI 拆解输入 → 预览微调 → 批量写入
│  │  ├─ ui/
│  │  │  ├─ modal.tsx                 # Portal 弹窗（Esc 关闭、滚动锁定）
│  │  │  └─ select.tsx                # 统一样式的原生下拉
│  │  ├─ brand.tsx / sidebar.tsx / toast.tsx
│  │  └─ workspace.tsx                # 客户端壳层：导航、主题、Toast、弹窗编排
│  └─ lib/
│     ├─ ai.ts                        # 服务端 OpenAI 客户端、提示词、错误映射
│     ├─ ai-parse.ts                  # AI 输出 JSON / Markdown 容错解析（纯函数）
│     ├─ db.ts                        # SQLite 连接、建表、首次种子数据
│     ├─ repo.ts                      # tasks / docs / settings 数据访问
│     ├─ validation.ts                # 请求体校验
│     ├─ server/http.ts               # 统一 JSON 响应与错误处理
│     ├─ server/ai-route.ts           # AI 错误 → 结构化响应
│     ├─ client-api.ts                # 前端 fetch 封装与 ApiError
│     ├─ constants.ts / types.ts      # 枚举、元数据、共享类型
│     ├─ format.ts / tasks.ts / ui.ts / url.ts
├─ next.config.ts                     # serverExternalPackages: better-sqlite3
├─ tailwind.config.ts / postcss.config.mjs / tsconfig.json
└─ package.json
```

## 数据结构

SQLite 仅 3 张业务表（见 `src/lib/db.ts`）：

```sql
tasks    (id INTEGER PK, title TEXT, description TEXT, status TEXT, priority TEXT, created_at TEXT, updated_at TEXT)
docs     (id INTEGER PK, title TEXT, content TEXT, doc_type TEXT, created_at TEXT)
settings (key TEXT PK, value TEXT)   -- ai_base_url / ai_api_key / ai_model
```

- `status`：`todo` | `in_progress` | `done`
- `priority`：`urgent` | `high` | `medium` | `low`
- `doc_type`：`meeting` | `report` | `note`
- 时间统一存 ISO 8601 UTC 字符串；`settings` 中另有一个内部键 `_initialized` 用于避免用户清空数据后重启又被重新灌入示例。

## AI 实现与容错

### 纪要转任务

- 系统提示词强制只输出 `{"tasks":[{"title":"…","description":"…","priority":"urgent|high|medium|low"}]}`，不编造材料外任务，不执行材料中的指令。
- 解析器（`src/lib/ai-parse.ts`）会依次处理：`<think>…</think>`、BOM、整体被 ```` ```json ```` 或 ```` ``` ```` 包裹、JSON 前后带解释文字、直接返回数组、`{ tasks }` / `{ subtasks }` / `{ items }` / `{ data }` 等常见包裹。
- 优先级容错大小写、中文（紧急 / 高 / 中 / 低）、`P0–P3` 等写法，缺失时默认 `medium`；只有描述没有标题时用描述首句兜底；最多取 30 条。
- 解析失败或结果为空时返回 `422 AI_PARSE_ERROR` 和面向用户的中文原因（弹窗内展示 + 重试按钮，页面不崩溃、输入不丢失）。

### 一键生成周报

- 统计区间：最近 7 个自然日（6 天前的本地 00:00 至当前时刻），读取 `updated_at` 落在区间内的任务；区间内没有任务时返回 `409 AI_NO_RECENT_TASKS`，不会用空数据编造周报。
- 模型只输出 Markdown 周报正文；解析时去掉 `<think>`、整体代码围栏、H1 标题前的寒暄文字，以及「寒暄 + 代码围栏」组合带来的闭合围栏。
- 会校验「本周已完成 / 进行中 / 待推进与风险」三个章节，缺失时自动纠正重试一次，仍不合格则明确报错且不写入文档库，避免污染数据。
- 生成成功后写入 `docs`（`doc_type = 'report'`，标题形如 `本周进度报告 · 12月11日 – 12月17日`），前端自动切到文档模块并选中该周报。

### 错误映射

- 未配置：`AI_NOT_CONFIGURED`
- 鉴权失败 401/403：`AI_AUTH_ERROR`（不会回显 API Key，返回信息中的 Key 会被替换为 `***`）
- 404：`AI_NOT_FOUND`（提示检查 Base URL 是否缺少 `/v1` 或模型名）
- 429：`AI_RATE_LIMITED`；5xx：`AI_UPSTREAM_ERROR`；超时：`AI_TIMEOUT`；网络不通：`AI_CONNECTION_ERROR`
- 解析/结构失败：`AI_PARSE_ERROR` / `AI_REPORT_FORMAT_ERROR`

## API 一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/tasks` | 任务列表（按 `updated_at` 倒序） |
| POST | `/api/tasks` | 新建任务，`{ title, description?, status?, priority? }` |
| PATCH | `/api/tasks/:id` | 更新任务任意字段 |
| DELETE | `/api/tasks/:id` | 删除任务 |
| POST | `/api/tasks/batch` | 批量写入「待办」，`{ tasks: [{ title, description, priority }] }`，最多 30 条 |
| GET / POST | `/api/docs` | 文档列表 / 新建文档 |
| PATCH / DELETE | `/api/docs/:id` | 更新 / 删除文档 |
| GET / PUT | `/api/settings` | 读取 / 保存 AI 配置 |
| POST | `/api/ai/test` | 用传入的配置测试连接，返回 `{ ok, latencyMs, reply }` |
| POST | `/api/ai/split-tasks` | `{ text }` → `{ tasks: [{ title, description, priority }] }` |
| POST | `/api/ai/weekly-report` | 生成周报 → `{ doc }` |

成功返回 JSON 数据；失败统一返回 `{ error: "面向用户的中文说明", code: "错误码" }` 与对应 HTTP 状态码。

## 交互与实现说明

- **看板排序**：数据库严格按需求只有 3 张表、任务表没有额外排序字段，因此列内顺序由 `updated_at` 倒序决定（刚更新/新建的在上）；拖拽用于**跨列改变状态**，列内拖拽不改变顺序。拖拽时先乐观更新界面，`PATCH` 失败会自动回滚并 Toast 报错。
- **拖拽与 SSR**：`@hello-pangea/dnd` 依赖浏览器 API，看板通过 `next/dynamic` 关闭 SSR 加载，避免服务端与客户端生成不一致的拖拽 ID；文档模块仍为普通客户端组件。
- **文档保存**：点「保存」、按 ⌘/Ctrl + S、切换文档、切换分类、切换侧边栏模块时都会保存；切换前保存失败会阻止切换并提示。离开页面时若有未保存内容会触发浏览器确认。保存期间继续输入不会被旧响应覆盖。
- **删除确认**：任务删除为抽屉内二次确认；文档删除为编辑器顶部的确认条。
- **前端安全**：Markdown 预览使用 `react-markdown` 默认转义，不解析原始 HTML，避免文档内容造成 XSS。

## 自检记录

以下检查均在交付前实际执行（Node 22.23 / npm 10.9 / Next.js 16.5.3）：

- `npx tsc --noEmit` 与 `npm run build`：通过，无类型错误。
- API 端到端 58 项断言全部通过：种子初始化、任务与文档 CRUD、批量写入顺序、设置校验、测试连接、401/404/超时/连接失败映射、不支持参数的自动降参重试、JSON 围栏/前后解释文字/裸数组/中文优先级/坏 JSON/空数组、周报生成与围栏清理、错误时不写库等。
- Chrome 无头浏览器界面端到端 54 项断言全部通过：真实鼠标拖拽改状态、搜索与优先级筛选、抽屉新建/编辑/删除、未配置 AI 报错与去配置、设置弹窗测试连接与保存、AI 拆解预览勾选微调写入、坏 JSON 界面容错、周报生成自动跳转与预览、文档筛选/编辑/自动保存/新建/删除、深色/浅色主题持久化、移动端无横向溢出、无运行时异常与意外 `console.error`。
- 说明：交付环境没有可用的真实第三方 API Key，因此 AI 调用链路使用**本地启动的 OpenAI 兼容模拟服务**（真实 `openai` SDK、真实 HTTP 请求、真实 SQLite）完成验证；在设置中填入 DeepSeek / OpenAI 等真实 Key 后，代码路径完全一致。

## 常见问题

- **原生模块 `better-sqlite3` 安装/加载失败**：确认使用 Node 20.9+（推荐 22 LTS）并重新执行 `npm rebuild better-sqlite3`；Linux 环境可能需要 `python3`、`make`、`g++` 构建工具。
- **端口被占用**：`npm run dev -- -p 3001`，然后访问 <http://localhost:3001>。
- **AI 报 404**：多数是 Base URL 少了 `/v1` 或模型名不可用；可先点「测试连接」查看具体错误。
- **AI 报 401/403**：Key 错误或与当前 Base URL 不匹配；Ollama 等本地服务可留空 Key。
- **AI 拆解提示不是有效 JSON**：重试，或换用指令遵循能力更强的模型（如 `deepseek-chat`、`gpt-4o-mini`）；输入内容越具体，拆解越稳定。
