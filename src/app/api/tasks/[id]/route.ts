import { NextResponse } from "next/server";

import { deleteTask, updateTask } from "@/lib/repo";
import { handleRouteError, jsonError, jsonOk, readJsonBody } from "@/lib/server/http";
import { parseIdParam, parseTaskUpdate } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);

    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const patch = parseTaskUpdate(parsed.value);
    const task = updateTask(id, patch);
    if (!task) return jsonError("任务不存在，可能已被删除。", 404, "TASK_NOT_FOUND");
    return jsonOk({ task });
  } catch (error) {
    return handleRouteError(error, "更新任务失败，请稍后重试。");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const deleted = deleteTask(id);
    if (!deleted) return jsonError("任务不存在，可能已被删除。", 404, "TASK_NOT_FOUND");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error, "删除任务失败，请稍后重试。");
  }
}
