import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserId } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Followup } from "@/models/Followup";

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
  const followups = await Followup.find({ createdBy: userId }).sort({ date: 1 }).limit(200).lean();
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
  const followup = await Followup.create({
    ...parsed.data,
    date: new Date(parsed.data.date),
    createdBy: userId,
  });

  return NextResponse.json({ success: true, data: followup }, { status: 201 });
}
