import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { ACTIVE_PROJECT_COOKIE, activeCookieOptions } from "@/lib/projects";
import { Project } from "@/models/Project";

const schema = z.object({ projectId: z.string() });

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !Types.ObjectId.isValid(parsed.data.projectId)) {
    return NextResponse.json({ success: false, message: "Invalid project" }, { status: 400 });
  }

  await connectToDatabase();
  if (!(await Project.exists({ _id: parsed.data.projectId }))) {
    return NextResponse.json({ success: false, message: "Project not found" }, { status: 404 });
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set(ACTIVE_PROJECT_COOKIE, parsed.data.projectId, activeCookieOptions);
  return res;
}
