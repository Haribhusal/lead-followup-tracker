import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { scanWebsite } from "@/lib/website-scan";

const schema = z.object({ url: z.string().trim().min(3).max(500) });

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Only admins and managers can scan websites" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Enter a website URL" }, { status: 400 });
  }

  try {
    const result = await scanWebsite(parsed.data.url);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("[projects/scan]", error);
    const message = error instanceof Error ? error.message : "Could not scan that website";
    return NextResponse.json({ success: false, message }, { status: 502 });
  }
}
