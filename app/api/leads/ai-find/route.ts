import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { findLeadsWithAi } from "@/lib/ai-lead-find";
import { getAuthUser } from "@/lib/api-auth";
import { getActiveProject } from "@/lib/projects";

// Web search can take a few minutes; give the function room on serverless hosts.
export const maxDuration = 300;

const requestSchema = z.object({
  query: z.string().min(10, "Describe the kind of leads you want in more detail"),
  count: z.number().int().min(1).max(20).optional().default(5),
});

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  if (user.role === "member") {
    return NextResponse.json({ success: false, message: "Only admins and managers can run AI lead search" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid payload", errors: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const result = await findLeadsWithAi({
      project: await getActiveProject(),
      query: parsed.data.query,
      count: parsed.data.count,
      requestedByUserId: user.id,
      notifyEmail: user.email,
    });

    return NextResponse.json({
      success: true,
      data: result.leads,
      coldEmailsDrafted: result.coldEmailsDrafted,
      coldEmailsSent: result.coldEmailsSent,
      emailed: result.emailed,
      emailError: result.emailError,
    });
  } catch (error) {
    console.error(error);
    const message = error instanceof Error ? error.message : "AI lead search failed";
    return NextResponse.json({ success: false, message }, { status: 502 });
  }
}
