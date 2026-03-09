import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserId } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Followup } from "@/models/Followup";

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

  let followup = null;

  if (parsed.data.followupId) {
    followup = await Followup.findOneAndUpdate(
      { _id: parsed.data.followupId, createdBy: userId },
      { status: parsed.data.status },
      { new: true },
    );
  }

  if (!followup) {
    followup = await Followup.create({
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
