import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { projectInputSchema } from "@/lib/project-fields";
import { ACTIVE_PROJECT_COOKIE, activeCookieOptions, listProjects, toProjectProfile } from "@/lib/projects";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { Project } from "@/models/Project";

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ success: true, data: await listProjects() });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Only admins and managers can create projects" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = projectInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: parsed.error.issues[0]?.message || "Invalid payload" }, { status: 400 });
  }

  const { leadSearchQuery, ...fields } = parsed.data;

  await connectToDatabase();
  const project = await Project.create({ ...fields, createdBy: user.id });
  await AiOutreachSettings.create({ projectId: project._id, query: leadSearchQuery, enabled: false });

  const res = NextResponse.json({ success: true, data: toProjectProfile(project.toObject()) }, { status: 201 });
  res.cookies.set(ACTIVE_PROJECT_COOKIE, String(project._id), activeCookieOptions);
  return res;
}
