import type { AISettings } from "@/lib/types";
import { testAIConnection } from "@/lib/ai";
import { aiErrorResponse } from "@/lib/server/ai-route";
import { handleRouteError, jsonOk, readJsonBody } from "@/lib/server/http";
import { parseAISettingsInput } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 使用表单当前填写的配置（无需先保存）测试 AI 服务是否可用。 */
export async function POST(request: Request) {
  let settings: AISettings | undefined;
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    settings = parseAISettingsInput(parsed.value);
    const result = await testAIConnection(settings);
    return jsonOk({ ok: true, latencyMs: result.latencyMs, reply: result.reply });
  } catch (error) {
    if (settings) return aiErrorResponse(error, settings);
    return handleRouteError(error, "测试 AI 连接失败，请稍后重试。");
  }
}
