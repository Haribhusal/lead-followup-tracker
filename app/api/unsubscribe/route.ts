import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { normalizeEmail, suppressEmail, verifyUnsubscribeToken } from "@/lib/unsubscribe";

// Public endpoint. Handles both the RFC 8058 one-click POST that mail clients
// send from the List-Unsubscribe header, and the confirm form on /unsubscribe.
export async function POST(req: NextRequest) {
  const email = normalizeEmail(req.nextUrl.searchParams.get("e") || "");
  const token = req.nextUrl.searchParams.get("t") || "";

  let fromConfirmPage = false;
  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    fromConfirmPage = form?.get("confirm") === "1";
  }

  if (!verifyUnsubscribeToken(email, token)) {
    if (fromConfirmPage) {
      return NextResponse.redirect(new URL("/unsubscribe?status=invalid", req.url), 303);
    }
    return new NextResponse("Invalid unsubscribe link", { status: 400 });
  }

  await connectToDatabase();
  await suppressEmail(email, "unsubscribed");

  if (fromConfirmPage) {
    return NextResponse.redirect(new URL("/unsubscribe?status=done", req.url), 303);
  }
  return new NextResponse("Unsubscribed", { status: 200 });
}
