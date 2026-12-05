import { Schema, model, models } from "mongoose";

// Global do-not-contact list: no project ever emails an address on it.
const SuppressionSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    reason: { type: String, enum: ["unsubscribed", "bounced", "invalid", "manual"], default: "manual" },
    note: { type: String, default: "" },
  },
  { timestamps: true },
);

export const Suppression = models.Suppression || model("Suppression", SuppressionSchema);
