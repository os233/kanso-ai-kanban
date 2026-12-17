import { NextResponse } from "next/server";

import { createTasksBatch } from "@/lib/repo";
import { handleRouteError, readJsonBody } from "@/lib/server/http";
import { parseTasksBatch } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const items = parseTasksBatch(parsed.value);
    const tasks = createTasksBatch(items);
    return NextResponse.json({ tasks }, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "批量写入任务失败，请稍后重试。");
  }
}
