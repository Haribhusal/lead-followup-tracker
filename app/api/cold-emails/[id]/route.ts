import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { ColdEmail } from "@/models/ColdEmail";

const updateSchema = z.object({
  subject: z.string().min(1).optional(),
  body: z.string().min(1).optional(),
  // queued = approve: the outreach worker sends it with the daily cap and spacing applied.
  status: z.enum(["pending", "queued", "discarded"]).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const update: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.status === "queued") {
    update.scheduledFor = new Date();
  }
  const draft = await ColdEmail.findOneAndUpdate(
    { _id: id, projectId, status: { $in: ["pending", "queued"] } },
    update,
    { new: true },
  );
  if (!draft) {
    return NextResponse.json({ success: false, message: "Draft not found or already sent" }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: draft });
}
