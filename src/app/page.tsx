import { Workspace } from "@/components/workspace";
import { getAISettings, listDocs, listTasks } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function HomePage() {
  // 首次调用时自动建表并写入示例数据；之后直接读取本地 SQLite。
  const tasks = listTasks();
  const docs = listDocs();
  const settings = getAISettings();

  return <Workspace initialTasks={tasks} initialDocs={docs} initialSettings={settings} />;
}
