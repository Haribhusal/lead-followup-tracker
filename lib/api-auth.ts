import { getToken } from "next-auth/jwt";
import { Types } from "mongoose";
import type { NextRequest } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";

export async function getAuthUserId(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  const userId = typeof token?.id === "string" ? token.id : null;

  if (userId && Types.ObjectId.isValid(userId)) {
    return userId;
  }

  if (token?.email) {
    await connectToDatabase();
    const user = await User.findOne({ email: token.email }).lean();
    if (user) {
      return String(user._id);
    }
  }

  return null;
}
