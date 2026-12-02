import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserId } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { Lead } from "@/models/Lead";
import { Note } from "@/models/Note";

const schema = z.object({
  leadId: z.string(),
  content: z.string().min(1),
});

async function leadInActiveProject(leadId: string) {
  if (!Types.ObjectId.isValid(leadId)) {
    return false;
  }
  const projectId = await getActiveProjectId();
  return Boolean(await Lead.exists({ _id: leadId, projectId }));
}

export async function GET(req: NextRequest) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const leadId = req.nextUrl.searchParams.get("leadId");
  if (!leadId) {
    return NextResponse.json({ success: false, message: "leadId is required" }, { status: 400 });
  }

  await connectToDatabase();
  if (!(await leadInActiveProject(leadId))) {
    return NextResponse.json({ success: false, message: "Lead not found" }, { status: 404 });
  }
  const notes = await Note.find({ leadId }).sort({ createdAt: -1 }).limit(200).lean();
  return NextResponse.json({ success: true, data: notes });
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
  if (!(await leadInActiveProject(parsed.data.leadId))) {
    return NextResponse.json({ success: false, message: "Lead not found" }, { status: 404 });
  }
  const note = await Note.create({
    ...parsed.data,
    createdBy: userId,
  });

  return NextResponse.json({ success: true, data: note }, { status: 201 });
}
