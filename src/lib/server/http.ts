import { NextResponse } from "next/server";

import { ValidationError } from "@/lib/validation";

export function jsonError(
  message: string,
  status: number,
  code = "REQUEST_FAILED",
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json({ error: message, code, ...extra }, { status });
}

export function jsonOk<T extends Record<string, unknown>>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; value: unknown } | { ok: false; response: NextResponse }> {
  try {
    const value: unknown = await request.json();
    return { ok: true, value };
  } catch {
    return {
      ok: false,
      response: jsonError("请求体不是合法的 JSON。", 400, "INVALID_JSON"),
    };
  }
}

/** 通用路由错误处理：输入错误返回 400，其余记录日志并返回 500，不泄露内部细节。 */
export function handleRouteError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof ValidationError) {
    return jsonError(error.message, 400, "VALIDATION_ERROR");
  }
  console.error(`[api] ${fallbackMessage}:`, error);
  return jsonError(fallbackMessage, 500, "INTERNAL_ERROR");
}
