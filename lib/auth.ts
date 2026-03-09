import bcrypt from "bcryptjs";
import type { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { Types } from "mongoose";
import { z } from "zod";

import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";

const credentialSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const providers: NonNullable<AuthOptions["providers"]> = [
  CredentialsProvider({
    name: "Credentials",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      const parsed = credentialSchema.safeParse(credentials);
      if (!parsed.success) {
        return null;
      }

      await connectToDatabase();
      const user = await User.findOne({ email: parsed.data.email }).lean();
      if (!user?.passwordHash) {
        return null;
      }

      const isMatch = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!isMatch) {
        return null;
      }

      return {
        id: String(user._id),
        email: user.email,
        name: user.name,
        image: user.image,
      };
    },
  }),
];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  );
}

export const authOptions: AuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt" },
  providers,
  callbacks: {
    async signIn({ user, account }) {
      if (!user.email) {
        return false;
      }

      await connectToDatabase();
      const existing = await User.findOne({ email: user.email });
      if (!existing) {
        await User.create({
          name: user.name || user.email.split("@")[0],
          email: user.email,
          image: user.image,
          provider: account?.provider || "credentials",
        });
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.id = user.id;
      }

      if (token.email) {
        await connectToDatabase();
        const found = await User.findOne({ email: token.email }).lean();
        if (found) {
          token.id = String(found._id);
        }
      }

      if (typeof token.id === "string" && !Types.ObjectId.isValid(token.id) && token.email) {
        await connectToDatabase();
        const found = await User.findOne({ email: token.email }).lean();
        if (found) {
          token.id = String(found._id);
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id || "");
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
};
