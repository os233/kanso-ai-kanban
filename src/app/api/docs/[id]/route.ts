import { NextResponse } from "next/server";

import { deleteDoc, updateDoc } from "@/lib/repo";
import { handleRouteError, jsonError, jsonOk, readJsonBody } from "@/lib/server/http";
import { parseDocUpdate, parseIdParam } from "@/lib/validation";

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

    const patch = parseDocUpdate(parsed.value);
    const doc = updateDoc(id, patch);
    if (!doc) return jsonError("文档不存在，可能已被删除。", 404, "DOC_NOT_FOUND");
    return jsonOk({ doc });
  } catch (error) {
    return handleRouteError(error, "保存文档失败，请稍后重试。");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const deleted = deleteDoc(id);
    if (!deleted) return jsonError("文档不存在，可能已被删除。", 404, "DOC_NOT_FOUND");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error, "删除文档失败，请稍后重试。");
  }
}
