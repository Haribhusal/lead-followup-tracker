import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { normalizeEmail, suppressEmail } from "@/lib/unsubscribe";
import { Suppression } from "@/models/Suppression";

const addSchema = z.object({ email: z.string().trim().email() });

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  await connectToDatabase();
  const data = await Suppression.find().sort({ createdAt: -1 }).limit(500).lean();
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role === "member") {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  const parsed = addSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Enter a valid email address" }, { status: 400 });
  }
  await connectToDatabase();
  const email = normalizeEmail(parsed.data.email);
  await suppressEmail(email, "manual", String(await getActiveProjectId()));
  return NextResponse.json({ success: true });
}

// Removing an address re-allows email to it, so only admins can do it.
export async function DELETE(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "admin") {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  const email = normalizeEmail(req.nextUrl.searchParams.get("email") || "");
  if (!email) {
    return NextResponse.json({ success: false, message: "Missing email" }, { status: 400 });
  }
  await connectToDatabase();
  await Suppression.deleteOne({ email });
  return NextResponse.json({ success: true });
}
