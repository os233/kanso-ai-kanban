import { splitTasksWithAI } from "@/lib/ai";
import { getAISettings } from "@/lib/repo";
import { aiErrorResponse } from "@/lib/server/ai-route";
import { handleRouteError, jsonOk, readJsonBody } from "@/lib/server/http";
import { parseSplitTaskRequest } from "@/lib/validation";
import type { AISettings } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let settings: AISettings | undefined;
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const { text } = parseSplitTaskRequest(parsed.value);
    settings = getAISettings();
    const tasks = await splitTasksWithAI(text, settings);
    return jsonOk({ tasks });
  } catch (error) {
    if (settings) return aiErrorResponse(error, settings);
    return handleRouteError(error, "AI 拆解任务失败，请稍后重试。");
  }
}
