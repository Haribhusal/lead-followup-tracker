import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { sendColdEmailDraft } from "@/lib/cold-email-send";
import { connectToDatabase } from "@/lib/mongodb";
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
  const draft = await ColdEmail.findOne({ _id: id, projectId: project.id, status: "pending" });
  if (!draft) {
    return NextResponse.json({ success: false, message: "Draft not found or already sent" }, { status: 404 });
  }

  try {
    await sendColdEmailDraft({ draft, project, sentByUserId: user.id });
  } catch {
    return NextResponse.json({ success: false, message: draft.error || "Failed to send email" }, { status: 502 });
  }

  return NextResponse.json({ success: true, data: draft });
}
