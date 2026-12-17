import { NextResponse } from "next/server";

import { createDoc, listDocs } from "@/lib/repo";
import { handleRouteError, jsonOk, readJsonBody } from "@/lib/server/http";
import { parseDocCreate } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return jsonOk({ docs: listDocs() });
  } catch (error) {
    return handleRouteError(error, "读取文档列表失败，请稍后重试。");
  }
}

export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const input = parseDocCreate(parsed.value);
    const doc = createDoc(input);
    return NextResponse.json({ doc }, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "创建文档失败，请稍后重试。");
  }
}
