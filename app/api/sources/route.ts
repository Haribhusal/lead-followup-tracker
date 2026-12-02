import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserId } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { Source } from "@/models/Source";

const schema = z.object({
  name: z.string().min(2),
  type: z.enum(["csv", "excel", "json", "api", "url", "manual"]),
  fileType: z.string().optional(),
  url: z.string().url().optional(),
  description: z.string().optional(),
  columnMapping: z
    .array(
      z.object({
        uploadedColumn: z.string(),
        systemField: z.string(),
      }),
    )
    .optional(),
});

export async function GET(req: NextRequest) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const sources = await Source.find({ projectId }).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ success: true, data: sources });
}

export async function POST(req: NextRequest) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const source = await Source.create({ ...parsed.data, projectId, uploadedBy: userId });
  return NextResponse.json({ success: true, data: source }, { status: 201 });
}
