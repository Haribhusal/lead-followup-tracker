import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { canManageProject, findAccessibleProject } from "@/lib/projects";
import { Project } from "@/models/Project";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({ memberIds: z.array(z.string()).max(500) });

/** Replace the list of users (besides the owner and admins) who can open this project. */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const project = await findAccessibleProject(user, id);
  if (!project) {
    return NextResponse.json({ success: false, message: "Project not found" }, { status: 404 });
  }
  if (!canManageProject(user, project)) {
    return NextResponse.json({ success: false, message: "Only the project owner or an admin can share it" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !parsed.data.memberIds.every((memberId) => Types.ObjectId.isValid(memberId))) {
    return NextResponse.json({ success: false, message: "Invalid members" }, { status: 400 });
  }

  const owner = String(project.createdBy || "");
  const requested = [...new Set(parsed.data.memberIds)].filter((memberId) => memberId !== owner);
  const existing = await User.find({ _id: { $in: requested } }).distinct("_id");
  const memberIds = existing.map((memberId) => new Types.ObjectId(String(memberId)));

  await Project.updateOne({ _id: project._id }, { $set: { memberIds } });
  return NextResponse.json({ success: true, data: { memberIds: memberIds.map(String) } });
}
