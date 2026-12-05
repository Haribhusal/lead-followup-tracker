import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Project } from "@/models/Project";

const schema = z.object({
  bookingLink: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || /^https?:\/\//i.test(v), "Booking link must start with http:// or https://"),
  pricing: z.string().trim().max(5000),
});

/** Saves the inputs the reply assistant uses: booking link and pricing. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Only admins and managers can change these settings" }, { status: 403 });
  }
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!Types.ObjectId.isValid(id) || !parsed.success) {
    return NextResponse.json({ success: false, message: parsed.error?.issues[0]?.message || "Invalid request" }, { status: 400 });
  }

  await connectToDatabase();
  const updated = await Project.updateOne({ _id: id }, { $set: parsed.data });
  if (!updated.matchedCount) {
    return NextResponse.json({ success: false, message: "Project not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
