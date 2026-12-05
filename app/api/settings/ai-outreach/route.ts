import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";

const updateSchema = z.object({
  enabled: z.boolean().optional(),
  query: z.string().max(2000).optional(),
  count: z.number().int().min(1).max(20).optional(),
  autoSendColdEmails: z.boolean().optional(),
  dailySendLimit: z.number().int().min(1).max(500).optional(),
  minutesBetweenSends: z.number().int().min(0).max(120).optional(),
  followupsEnabled: z.boolean().optional(),
  followupDelayDays: z.number().int().min(1).max(30).optional(),
  maxFollowups: z.number().int().min(0).max(5).optional(),
});

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "admin") {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const settings = await AiOutreachSettings.findOneAndUpdate(
    { projectId },
    { $setOnInsert: { projectId } },
    { upsert: true, new: true },
  );
  return NextResponse.json({ success: true, data: settings });
}

export async function PATCH(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "admin") {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const settings = await AiOutreachSettings.findOneAndUpdate(
    { projectId },
    { $set: parsed.data },
    { upsert: true, new: true },
  );

  return NextResponse.json({ success: true, data: settings });
}
