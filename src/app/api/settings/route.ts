import { getAISettings, saveAISettings } from "@/lib/repo";
import { handleRouteError, jsonOk, readJsonBody } from "@/lib/server/http";
import { parseAISettingsInput } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return jsonOk({ settings: getAISettings() });
  } catch (error) {
    return handleRouteError(error, "读取 AI 配置失败，请稍后重试。");
  }
}

export async function PUT(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const input = parseAISettingsInput(parsed.value);
    const settings = saveAISettings(input);
    return jsonOk({ settings });
  } catch (error) {
    return handleRouteError(error, "保存 AI 配置失败，请稍后重试。");
  }
}
