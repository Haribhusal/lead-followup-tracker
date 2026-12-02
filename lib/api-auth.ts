import { getToken } from "next-auth/jwt";
import { Types } from "mongoose";
import type { NextRequest } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";

export type AuthUser = {
  id: string;
  email?: string;
  role: "admin" | "manager" | "member";
};

export async function getAuthUser(req: NextRequest): Promise<AuthUser | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  const userId = typeof token?.id === "string" ? token.id : null;
  const tokenEmail = typeof token?.email === "string" ? token.email : null;

  if (!userId && !tokenEmail) {
    return null;
  }

  await connectToDatabase();

  let user: {
    _id: unknown;
    email?: unknown;
    role?: unknown;
  } | null = null;

  if (userId && Types.ObjectId.isValid(userId)) {
    user = await User.findById(userId).select("email role").lean();
  }

  if (!user && tokenEmail) {
    user = await User.findOne({ email: tokenEmail }).select("email role").lean();
  }

  if (!user) {
    return null;
  }

  let role: "admin" | "manager" | "member" = "member";
  if (user.role === "admin" || user.role === "manager" || user.role === "member") {
    role = user.role;
  } else {
    const hasAnotherAdmin = await User.exists({ role: "admin", _id: { $ne: user._id } });
    role = hasAnotherAdmin ? "member" : "admin";
    await User.findByIdAndUpdate(user._id, { role });
  }

  return {
    id: String(user._id),
    email: typeof user.email === "string" ? user.email : undefined,
    role,
  };
}

export async function getAuthUserId(req: NextRequest) {
  const user = await getAuthUser(req);
  return user?.id ?? null;
}
