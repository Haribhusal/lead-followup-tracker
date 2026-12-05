import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { getActiveProjectId } from "@/lib/projects";
import { draftReply, sendReply } from "@/lib/reply-assistant";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("draft") }),
  z.object({ action: z.literal("send"), subject: z.string().trim().min(1).max(300), body: z.string().trim().min(1).max(10000) }),
]);

/** Reply assistant: draft an AI answer to the lead's reply, or send the (edited) answer in the same thread. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!Types.ObjectId.isValid(id) || !parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid request" }, { status: 400 });
  }

  const projectId = await getActiveProjectId();
  try {
    if (parsed.data.action === "draft") {
      return NextResponse.json({ success: true, data: await draftReply(id, projectId) });
    }
    const result = await sendReply(id, projectId, parsed.data, user.id);
    return NextResponse.json({ success: result.ok, message: result.ok ? "Reply sent" : result.message }, { status: result.ok ? 200 : 400 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error instanceof Error ? error.message : "Failed" }, { status: 400 });
  }
}
