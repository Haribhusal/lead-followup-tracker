import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";

import { connectToDatabase } from "@/lib/mongodb";
import { isSignUpOpen } from "@/lib/signup";
import { User } from "@/models/User";

const schema = z.object({
  name: z.string().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ success: false, message: "Invalid input" }, { status: 400 });
    }

    // Only the very first account can sign itself up (it becomes the admin).
    if (!(await isSignUpOpen())) {
      return NextResponse.json({ success: false, message: "Sign-up is closed. Ask an admin to invite you." }, { status: 403 });
    }

    await connectToDatabase();
    const existing = await User.findOne({ email: parsed.data.email }).lean();
    if (existing) {
      return NextResponse.json({ success: false, message: "Email already in use" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    await User.create({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      provider: "credentials",
      role: "admin",
    });

    return NextResponse.json({ success: true, message: "Account created" }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
