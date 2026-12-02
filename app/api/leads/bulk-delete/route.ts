import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserId } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { Lead } from "@/models/Lead";

const schema = z.object({
  ids: z.array(z.string()).min(1),
});

export async function POST(req: NextRequest) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid payload", errors: parsed.error.flatten() }, { status: 400 });
  }

  const invalidId = parsed.data.ids.find((id) => !Types.ObjectId.isValid(id));
  if (invalidId) {
    return NextResponse.json({ success: false, message: "Invalid id found in ids list" }, { status: 400 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();

  const objectIds = parsed.data.ids.map((id) => new Types.ObjectId(id));
  const result = await Lead.deleteMany({ _id: { $in: objectIds }, projectId });

  return NextResponse.json({ success: true, deletedCount: result.deletedCount ?? 0 });
}
