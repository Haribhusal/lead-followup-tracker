import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { plainTextToHtml, sendMail } from "@/lib/mailer";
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
  if (project.disabled) {
    return NextResponse.json(
      { success: false, message: `"${project.businessName}" is disabled. Turn it on in Projects to send emails.` },
      { status: 409 },
    );
  }
  const draft = await ColdEmail.findOne({ _id: id, projectId: project.id, status: "pending" });
  if (!draft) {
    return NextResponse.json({ success: false, message: "Draft not found or already sent" }, { status: 404 });
  }

  try {
    await sendMail({
      to: draft.to,
      subject: draft.subject,
      html: plainTextToHtml(draft.body),
      text: draft.body,
      fromName: project.senderName || project.businessName,
      replyTo: project.email,
    });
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
