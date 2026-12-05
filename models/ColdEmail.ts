import { Schema, model, models, Types } from "mongoose";

const ColdEmailSchema = new Schema(
  {
    projectId: { type: Types.ObjectId, ref: "Project", required: true, index: true },
    leadId: { type: Types.ObjectId, ref: "Lead", required: true, index: true },
    to: { type: String, required: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    status: { type: String, enum: ["pending", "sent", "discarded", "failed", "suppressed"], default: "pending", index: true },
    sentAt: { type: Date },
    error: { type: String },
  },
  { timestamps: true },
);

export const ColdEmail = models.ColdEmail || model("ColdEmail", ColdEmailSchema);
