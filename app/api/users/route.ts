import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";

const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6),
  role: z.enum(["admin", "manager", "member"]),
});

function formatUser(user: {
  _id: unknown;
  name?: unknown;
  email?: unknown;
  role?: unknown;
  provider?: unknown;
  createdAt?: unknown;
}) {
  return {
    id: String(user._id),
    name: typeof user.name === "string" ? user.name : "",
    email: typeof user.email === "string" ? user.email : "",
    role: typeof user.role === "string" ? user.role : "member",
    provider: typeof user.provider === "string" ? user.provider : "credentials",
    createdAt: user.createdAt ? new Date(String(user.createdAt)).toLocaleDateString() : undefined,
  };
}

export async function GET(req: NextRequest) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  if (authUser.role !== "admin") {
    return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
  }

  await connectToDatabase();
  const users = await User.find().sort({ createdAt: -1 }).select("name email role provider createdAt").lean();

  return NextResponse.json({ success: true, data: users.map(formatUser) });
}

export async function POST(req: NextRequest) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  if (authUser.role !== "admin") {
    return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid input", errors: parsed.error.flatten() }, { status: 400 });
  }

  await connectToDatabase();

  const existing = await User.findOne({ email: parsed.data.email }).lean();
  if (existing) {
    return NextResponse.json({ success: false, message: "Email already in use" }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const created = await User.create({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash,
    role: parsed.data.role,
    provider: "credentials",
  });

  return NextResponse.json({ success: true, data: formatUser(created.toObject()) }, { status: 201 });
}
