import type { AISettings } from "@/lib/types";
import { toPublicAIError } from "@/lib/ai";
import { jsonError } from "@/lib/server/http";
import type { NextResponse } from "next/server";

/** 将 AI 相关异常转换为结构化错误响应；对外只暴露可读信息，不泄露 Key。 */
export function aiErrorResponse(error: unknown, settings?: AISettings): NextResponse {
  const publicError = toPublicAIError(error, settings);
  return jsonError(publicError.message, publicError.status, publicError.code);
}
