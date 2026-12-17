import "server-only";

import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

import type { DocType, TaskPriority, TaskStatus } from "@/lib/types";

interface GlobalWithDb {
  __kansoDb?: Database.Database;
  __kansoDbPath?: string;
}

const globalForDb = globalThis as unknown as GlobalWithDb;

export function resolveDbPath(): string {
  const fromEnv = process.env.DATABASE_PATH?.trim();
  return fromEnv ? path.resolve(fromEnv) : path.join(process.cwd(), "data", "kanban.db");
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('urgent', 'high', 'medium', 'low')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_updated_at ON tasks(updated_at);

CREATE TABLE IF NOT EXISTS docs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  doc_type TEXT NOT NULL DEFAULT 'note' CHECK (doc_type IN ('meeting', 'report', 'note')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_docs_type_created ON docs(doc_type, created_at);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

const SEED_FLAG_KEY = "_initialized";

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

const SEED_TASKS: Array<{
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  createdHoursAgo: number;
  updatedHoursAgo: number;
}> = [
  {
    title: "梳理 v2.0 版本需求范围",
    description:
      "与设计、研发对齐冲刺目标，明确「登录与团队邀请」「看板性能」「接口文档」三项必做需求并冻结范围。\n\n- 输出需求清单与验收标准\n- 在周会上同步结论",
    status: "done",
    priority: "high",
    createdHoursAgo: 144,
    updatedHoursAgo: 48,
  },
  {
    title: "完成登录与团队邀请流程联调",
    description:
      "打通邮箱验证码登录与邀请链接加入团队的完整链路，覆盖验证码过期、重复邀请、链接失效等异常场景，周五前达到可演示状态。",
    status: "in_progress",
    priority: "urgent",
    createdHoursAgo: 96,
    updatedHoursAgo: 6,
  },
  {
    title: "优化看板首屏加载性能",
    description:
      "合并首屏重复查询并加入短期缓存，把看板首次可交互时间压到 1.5 秒以内；周三前输出压测数据与优化前后对比。",
    status: "in_progress",
    priority: "high",
    createdHoursAgo: 72,
    updatedHoursAgo: 24,
  },
  {
    title: "补充 API 错误码与接入文档",
    description:
      "整理所有接口的统一错误码与示例响应，把常见接入问题补充到 README，降低前后端联调成本。",
    status: "todo",
    priority: "medium",
    createdHoursAgo: 50,
    updatedHoursAgo: 20,
  },
  {
    title: "整理用户访谈反馈并排优先级",
    description:
      "汇总 5 位种子用户的访谈记录，提炼高频痛点并按价值 / 成本排序，输出下个迭代的候选需求列表。",
    status: "todo",
    priority: "low",
    createdHoursAgo: 53,
    updatedHoursAgo: 49,
  },
];

const SEED_DOC: { title: string; doc_type: DocType; content: string; createdHoursAgo: number } = {
  title: "产品周会纪要 · 版本冲刺启动会",
  doc_type: "meeting",
  createdHoursAgo: 50,
  content: `# 产品周会纪要 · 版本冲刺启动会

**时间**：本周一 10:00 – 11:00  
**参会**：产品、设计、前端、后端（共 6 人）  
**主持**：产品负责人

## 一、本周目标

完成 **v2.0 版本冲刺** 的第一阶段：登录与团队邀请流程可用，并让新看板的首次加载时间降到 1.5 秒以内。

## 二、讨论结论

1. **登录与团队邀请**：沿用邮箱验证码 + 邀请链接方案，本周五前完成前后端联调。邀请链接有效期统一为 7 天。
2. **看板性能**：首屏接口存在重复查询，先做查询合并与缓存，再评估虚拟列表方案。
3. **接口文档**：后端补齐错误码说明，并把常见接入问题写进 README，降低联调成本。
4. **用户访谈**：本周访谈 5 位种子用户，重点验证任务优先级与周报是否符合真实工作流。

## 三、待办事项

- [ ] 完成登录与团队邀请流程联调（负责人：后端 @陈默 / 前端 @林夏，周五前）
- [ ] 优化看板首屏加载性能（负责人：前端 @林夏，周三前给出压测数据）
- [ ] 补充 API 错误码与接入文档（负责人：后端 @陈默）
- [ ] 整理用户访谈反馈并排优先级（负责人：产品 @周遥）

## 四、风险与依赖

> 短信通道的模板审核比预期慢 1 天。如果周四前仍未通过，将先用邮箱验证码上线，短信作为后续增量。

## 五、下次会议

下周一 10:00，同步冲刺进度与性能压测结果。
`,
};

function seedIfNeeded(db: Database.Database): void {
  const initialized = db.prepare("SELECT value FROM settings WHERE key = ?").get(SEED_FLAG_KEY) as
    | { value: string }
    | undefined;
  if (initialized) return;

  const seed = db.transaction(() => {
    const taskCount = (db.prepare("SELECT COUNT(*) AS count FROM tasks").get() as { count: number }).count;
    const docCount = (db.prepare("SELECT COUNT(*) AS count FROM docs").get() as { count: number }).count;

    if (taskCount === 0) {
      const insertTask = db.prepare(
        `INSERT INTO tasks (title, description, status, priority, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      );
      for (const task of SEED_TASKS) {
        insertTask.run(
          task.title,
          task.description,
          task.status,
          task.priority,
          hoursAgo(task.createdHoursAgo),
          hoursAgo(task.updatedHoursAgo),
        );
      }
    }

    if (docCount === 0) {
      db.prepare(
        `INSERT INTO docs (title, content, doc_type, created_at) VALUES (?, ?, ?, ?)`,
      ).run(SEED_DOC.title, SEED_DOC.content, SEED_DOC.doc_type, hoursAgo(SEED_DOC.createdHoursAgo));
    }

    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(SEED_FLAG_KEY, "1");
  });

  seed();
}

function createDb(dbPath: string): Database.Database {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.exec(SCHEMA_SQL);
  seedIfNeeded(db);
  return db;
}

/** 获取进程级单例数据库连接；首次调用时自动建表并写入示例数据。 */
export function getDb(): Database.Database {
  const dbPath = resolveDbPath();
  if (globalForDb.__kansoDb && globalForDb.__kansoDbPath === dbPath && globalForDb.__kansoDb.open) {
    return globalForDb.__kansoDb;
  }

  if (globalForDb.__kansoDb?.open) {
    try {
      globalForDb.__kansoDb.close();
    } catch {
      // 忽略关闭旧连接的异常
    }
  }

  const db = createDb(dbPath);
  globalForDb.__kansoDb = db;
  globalForDb.__kansoDbPath = dbPath;
  return db;
}
