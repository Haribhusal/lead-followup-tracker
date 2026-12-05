import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { runDailyAiOutreach } from "@/lib/ai-outreach-job";

// Triggered by Vercel Cron (see vercel.json). Vercel sends "Authorization: Bearer $CRON_SECRET"
// when the CRON_SECRET environment variable is set on the project.
export const dynamic = "force-dynamic";
// Web search plus drafting and sending emails takes minutes, not seconds.
export const maxDuration = 300;

function isAuthorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return false;
  }
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET) {
    console.error("[ai-outreach-cron] CRON_SECRET is not set; refusing to run");
    return NextResponse.json({ success: false, message: "CRON_SECRET is not configured" }, { status: 500 });
  }
  if (!isAuthorized(req)) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const results = await runDailyAiOutreach();
  console.log("[ai-outreach-cron] run result:", JSON.stringify(results));
  return NextResponse.json({ success: true, results });
}
