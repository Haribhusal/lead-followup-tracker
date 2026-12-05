import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { normalizeEmail, suppress } from "@/lib/outreach";
import { Suppression } from "@/models/Suppression";

const addSchema = z.object({ email: z.string().trim().email(), note: z.string().max(300).optional().default("") });
const removeSchema = z.object({ email: z.string().trim().min(3) });

async function requireManager(req: NextRequest) {
  const user = await getAuthUser(req);
  return user && user.role !== "member" ? user : null;
}

export async function GET(req: NextRequest) {
  if (!(await requireManager(req))) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  await connectToDatabase();
  const data = await Suppression.find().sort({ createdAt: -1 }).limit(1000).lean();
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  if (!(await requireManager(req))) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  const parsed = addSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Enter a valid email address" }, { status: 400 });
  }
  await connectToDatabase();
  await suppress(parsed.data.email, "manual", parsed.data.note);
  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const user = await requireManager(req);
  if (!user || user.role !== "admin") {
    return NextResponse.json({ success: false, message: "Only admins can remove addresses from the list" }, { status: 403 });
  }
  const parsed = removeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 });
  }
  await connectToDatabase();
  await Suppression.deleteOne({ email: normalizeEmail(parsed.data.email) });
  return NextResponse.json({ success: true });
}
