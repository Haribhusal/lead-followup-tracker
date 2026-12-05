import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { canManageProject, findAccessibleProject, toProjectProfile } from "@/lib/projects";
import { Project } from "@/models/Project";

const statusSchema = z.object({ disabled: z.boolean() });

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Only admins and managers can change project status" }, { status: 403 });
  }
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  const parsed = statusSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 });
  }

  const existing = await findAccessibleProject(user, id);
  if (!existing) {
    return NextResponse.json({ success: false, message: "Project not found" }, { status: 404 });
  }
  if (!canManageProject(user, existing)) {
    return NextResponse.json({ success: false, message: "Only the project owner or an admin can change its status" }, { status: 403 });
  }

  await connectToDatabase();
  if (!parsed.data.disabled && (await Project.collection.findOne({ _id: new Types.ObjectId(id), isDemo: true }))) {
    return NextResponse.json({ success: false, message: "The demo project holds sample data and can't be activated" }, { status: 400 });
  }
  const project = await Project.findByIdAndUpdate(id, { $set: { disabled: parsed.data.disabled } }, { returnDocument: "after" }).lean();
  if (!project) {
    return NextResponse.json({ success: false, message: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: toProjectProfile(project as Record<string, unknown>) });
}
