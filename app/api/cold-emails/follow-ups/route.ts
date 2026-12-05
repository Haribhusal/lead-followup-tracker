import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { runFollowUpSequence } from "@/lib/follow-up-sequence";
import { getActiveProjectId } from "@/lib/projects";

// Runs the follow-up sequence now for the active project (the daily cron runs it for all projects).
export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const projectId = await getActiveProjectId();
  const [result] = await runFollowUpSequence({ projectId: String(projectId) });
  return NextResponse.json({ success: true, data: result ?? { drafted: 0, sent: 0, failed: 0 } });
}
