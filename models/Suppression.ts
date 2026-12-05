import { Schema, model, models, Types } from "mongoose";

// Addresses that must never receive a cold email again, across every project.
const SuppressionSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    reason: { type: String, enum: ["unsubscribed", "manual"], default: "manual" },
    projectId: { type: Types.ObjectId, ref: "Project" },
  },
  { timestamps: true },
);

export const Suppression = models.Suppression || model("Suppression", SuppressionSchema);
