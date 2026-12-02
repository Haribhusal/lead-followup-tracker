import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserId } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";

const schema = z.object({
  leadId: z.string(),
  date: z.string(),
  type: z.enum(["call", "email", "meeting", "whatsapp", "other"]),
  status: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const followups = await Followup.find({ createdBy: userId, projectId }).sort({ date: 1 }).limit(200).lean();
  return NextResponse.json({ success: true, data: followups });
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
  if (!Types.ObjectId.isValid(parsed.data.leadId) || !(await Lead.exists({ _id: parsed.data.leadId, projectId }))) {
    return NextResponse.json({ success: false, message: "Lead not found" }, { status: 404 });
  }
  const followup = await Followup.create({
    ...parsed.data,
    projectId,
    date: new Date(parsed.data.date),
    createdBy: userId,
  });

  return NextResponse.json({ success: true, data: followup }, { status: 201 });
}
