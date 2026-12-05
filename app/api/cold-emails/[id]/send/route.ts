import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { deliverColdEmail } from "@/lib/outreach";
import { getActiveProject } from "@/lib/projects";
import { ColdEmail } from "@/models/ColdEmail";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  await connectToDatabase();
  const project = await getActiveProject();
  const draft = await ColdEmail.findOne({ _id: id, projectId: project.id, status: { $in: ["pending", "queued"] } }).select("_id");
  if (!draft) {
    return NextResponse.json({ success: false, message: "Draft not found or already sent" }, { status: 404 });
  }

  // Applies the project status, do-not-contact list, mail-server check and daily send limit.
  const result = await deliverColdEmail(draft._id);
  if (!result.ok) {
    return NextResponse.json({ success: false, message: result.message }, { status: 409 });
  }
  return NextResponse.json({ success: true, data: await ColdEmail.findById(draft._id).lean() });
}
