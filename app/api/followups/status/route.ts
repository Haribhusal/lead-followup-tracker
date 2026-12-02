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
  followupId: z.string().optional(),
  status: z.string().min(1),
});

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

  let followup = null;

  if (parsed.data.followupId && Types.ObjectId.isValid(parsed.data.followupId)) {
    followup = await Followup.findOneAndUpdate(
      { _id: parsed.data.followupId, createdBy: userId, projectId },
      { status: parsed.data.status },
      { new: true },
    );
  }

  if (!followup) {
    followup = await Followup.create({
      projectId,
      leadId: parsed.data.leadId,
      date: new Date(),
      type: "other",
      status: parsed.data.status,
      notes: "",
      createdBy: userId,
    });
  }

  return NextResponse.json({
    success: true,
    data: {
      id: String(followup._id),
      status: followup.status,
      notes: followup.notes || "",
      date: followup.date ? new Date(followup.date).toLocaleString() : "",
    },
  });
}
