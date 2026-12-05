import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { DEMO_RETURN_COOKIE, deleteDemoData, seedDemoProject } from "@/lib/demo";
import { connectToDatabase } from "@/lib/mongodb";
import { ACTIVE_PROJECT_COOKIE, activeCookieOptions } from "@/lib/projects";
import { Project } from "@/models/Project";

const schema = z.object({ enabled: z.boolean() });

/** Turns demo mode on (seed a sample project and switch to it) or off (delete it and switch back). */
export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Only admins and managers can use demo mode" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();

  if (parsed.data.enabled) {
    const current = req.cookies.get(ACTIVE_PROJECT_COOKIE)?.value;
    const currentIsReal =
      current && Types.ObjectId.isValid(current) && (await Project.collection.findOne({ _id: new Types.ObjectId(current), isDemo: { $ne: true } }));
    const demoId = await seedDemoProject(user.id);

    const res = NextResponse.json({ success: true, data: { projectId: demoId } });
    res.cookies.set(ACTIVE_PROJECT_COOKIE, demoId, activeCookieOptions);
    if (currentIsReal) {
      res.cookies.set(DEMO_RETURN_COOKIE, current, activeCookieOptions);
    }
    return res;
  }

  await deleteDemoData();
  const back = req.cookies.get(DEMO_RETURN_COOKIE)?.value;
  const backExists = back && Types.ObjectId.isValid(back) && (await Project.exists({ _id: back }));

  const res = NextResponse.json({ success: true });
  if (backExists) {
    res.cookies.set(ACTIVE_PROJECT_COOKIE, back, activeCookieOptions);
  } else {
    res.cookies.delete(ACTIVE_PROJECT_COOKIE);
  }
  res.cookies.delete(DEMO_RETURN_COOKIE);
  return res;
}
