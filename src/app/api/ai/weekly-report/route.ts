import { NextResponse } from "next/server";

import { generateWeeklyReportWithAI } from "@/lib/ai";
import { formatDateRange } from "@/lib/format";
import { createDoc, getAISettings, listRecentTasks } from "@/lib/repo";
import { aiErrorResponse } from "@/lib/server/ai-route";
import { handleRouteError, jsonError } from "@/lib/server/http";
import type { AISettings } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 最近 7 个自然日：从 6 天前的本地 00:00 到当前时刻（含今天）。 */
function getReportRange(now: Date): { start: Date; end: Date } {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  return { start, end: now };
}

export async function POST() {
  let settings: AISettings | undefined;
  try {
    settings = getAISettings();

    const now = new Date();
    const range = getReportRange(now);
    const tasks = listRecentTasks(range.start.toISOString());

    if (tasks.length === 0) {
      return jsonError(
        "最近 7 天内没有更新或完成的任务，暂时无法生成周报。请先新建、更新或推进任务后再试。",
        409,
        "AI_NO_RECENT_TASKS",
      );
    }

    const markdown = await generateWeeklyReportWithAI(tasks, range, settings);
    const title = `本周进度报告 · ${formatDateRange(range.start, range.end)}`;
    const doc = createDoc({ title, content: markdown, doc_type: "report" });

    return NextResponse.json({ doc }, { status: 201 });
  } catch (error) {
    if (settings) return aiErrorResponse(error, settings);
    return handleRouteError(error, "生成周报失败，请稍后重试。");
  }
}
