import { Schema, model, models } from "mongoose";

const UserSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    image: { type: String },
    provider: { type: String, default: "credentials" },
    passwordHash: { type: String },
    role: { type: String, enum: ["admin", "manager", "member"], default: "member", index: true },
  },
  { timestamps: true },
);

export const User = models.User || model("User", UserSchema);
