import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { decodeUnsubscribeEmail, suppress, verifyUnsubscribeToken } from "@/lib/outreach";

// Public. Handles both the confirm button on /unsubscribe and RFC 8058 one-click unsubscribe from mail clients.
export async function POST(req: NextRequest) {
  const e = req.nextUrl.searchParams.get("e") || "";
  const t = req.nextUrl.searchParams.get("t") || "";
  const email = decodeUnsubscribeEmail(e);
  if (!email || !verifyUnsubscribeToken(email, t)) {
    return NextResponse.json({ success: false, message: "Invalid unsubscribe link" }, { status: 400 });
  }

  await connectToDatabase();
  await suppress(email, "unsubscribed");

  const fromPage = (req.headers.get("content-type") || "").includes("application/x-www-form-urlencoded")
    && !(await req.text()).includes("List-Unsubscribe=One-Click");
  if (fromPage) {
    return NextResponse.redirect(new URL(`/unsubscribe?done=1`, req.url), 303);
  }
  return NextResponse.json({ success: true });
}
