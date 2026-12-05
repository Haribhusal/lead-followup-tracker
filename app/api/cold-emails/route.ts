import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { ColdEmail } from "@/models/ColdEmail";

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();
  const searchParams = req.nextUrl.searchParams;
  const status = searchParams.get("status");

  const filter: Record<string, unknown> = { projectId: await getActiveProjectId() };
  if (status) {
    filter.status = status;
  }

  const data = await ColdEmail.find(filter)
    .populate("leadId", "name company email website location score repliedAt")
    .sort({ createdAt: -1 })
    .limit(300)
    .lean();

  return NextResponse.json({ success: true, data });
}
