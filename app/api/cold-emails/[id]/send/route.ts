import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { sendColdEmail } from "@/lib/cold-email";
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
    const result = await sendColdEmail({
      to: draft.to,
      subject: draft.subject,
      body: draft.body,
      fromName: project.senderName || project.businessName,
      replyTo: project.email,
    });
    if (result.status === "suppressed") {
      draft.status = "suppressed";
      await draft.save();
      return NextResponse.json(
        { success: false, message: "This address has unsubscribed or is on the suppression list, so it was not sent." },
        { status: 409 },
      );
    }
    draft.status = "sent";
    draft.sentAt = new Date();
    await draft.save();
  } catch (error) {
    draft.status = "failed";
    draft.error = error instanceof Error ? error.message : "Failed to send email";
    await draft.save();
    return NextResponse.json({ success: false, message: draft.error }, { status: 502 });
  }

  return NextResponse.json({ success: true, data: draft });
}
