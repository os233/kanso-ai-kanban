import { NextResponse } from "next/server";

import { createTask, listTasks } from "@/lib/repo";
import { handleRouteError, jsonOk, readJsonBody } from "@/lib/server/http";
import { parseTaskCreate } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return jsonOk({ tasks: listTasks() });
  } catch (error) {
    return handleRouteError(error, "读取任务列表失败，请稍后重试。");
  }
}

export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const input = parseTaskCreate(parsed.value);
    const task = createTask(input);
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "创建任务失败，请稍后重试。");
  }
}
