import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { projectInputSchema } from "@/lib/project-fields";
import { ACTIVE_PROJECT_COOKIE, canManageProject, ensureProjects, findAccessibleProject, toProjectProfile } from "@/lib/projects";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { ColdEmail } from "@/models/ColdEmail";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Note } from "@/models/Note";
import { Project } from "@/models/Project";
import { Source } from "@/models/Source";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  const project = await findAccessibleProject(user, id);
  if (!project) {
    return NextResponse.json({ success: false, message: "Project not found" }, { status: 404 });
  }
  const settings = await AiOutreachSettings.findOne({ projectId: id }).select("query").lean();
  return NextResponse.json({
    success: true,
    data: { ...toProjectProfile(project as Record<string, unknown>), leadSearchQuery: settings?.query || "" },
  });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Only admins and managers can edit projects" }, { status: 403 });
  }
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = projectInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: parsed.error.issues[0]?.message || "Invalid payload" }, { status: 400 });
  }
  const { leadSearchQuery, ...fields } = parsed.data;

  const existing = await findAccessibleProject(user, id);
  if (!existing) {
    return NextResponse.json({ success: false, message: "Project not found" }, { status: 404 });
  }
  if (!canManageProject(user, existing)) {
    return NextResponse.json({ success: false, message: "Only the project owner or an admin can edit it" }, { status: 403 });
  }
  const project = await Project.findByIdAndUpdate(id, { $set: fields }, { new: true }).lean();
  if (!project) {
    return NextResponse.json({ success: false, message: "Project not found" }, { status: 404 });
  }
  await AiOutreachSettings.findOneAndUpdate({ projectId: id }, { $set: { query: leadSearchQuery } }, { upsert: true });

  return NextResponse.json({ success: true, data: toProjectProfile(project as Record<string, unknown>) });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "admin") {
    return NextResponse.json({ success: false, message: "Only admins can delete projects" }, { status: 403 });
  }
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  await connectToDatabase();
  await ensureProjects();
  if ((await Project.countDocuments()) <= 1) {
    return NextResponse.json({ success: false, message: "You can't delete the only project" }, { status: 400 });
  }

  const projectId = new Types.ObjectId(id);
  const leadIds = await Lead.find({ projectId }).distinct("_id");
  await Promise.all([
    Note.deleteMany({ leadId: { $in: leadIds } }),
    Lead.deleteMany({ projectId }),
    Source.deleteMany({ projectId }),
    Followup.deleteMany({ projectId }),
    ColdEmail.deleteMany({ projectId }),
    AiOutreachSettings.deleteMany({ projectId }),
  ]);
  await Project.findByIdAndDelete(projectId);

  const res = NextResponse.json({ success: true });
  if (req.cookies.get(ACTIVE_PROJECT_COOKIE)?.value === id) {
    res.cookies.delete(ACTIVE_PROJECT_COOKIE);
  }
  return res;
}
