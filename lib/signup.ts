import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";

/**
 * Self sign-up is only open until the first account exists. That account
 * becomes the admin, and from then on only admins can add users.
 */
export async function isSignUpOpen() {
  await connectToDatabase();
  return !(await User.exists({}));
}
