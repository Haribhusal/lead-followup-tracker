import { Schema, model, models, Types } from "mongoose";

const FollowupSchema = new Schema(
  {
    projectId: { type: Types.ObjectId, ref: "Project", required: true, index: true },
    leadId: { type: Types.ObjectId, ref: "Lead", required: true, index: true },
    date: { type: Date, required: true, index: true },
    type: {
      type: String,
      enum: ["call", "email", "meeting", "whatsapp", "other"],
      required: true,
    },
    status: { type: String, default: "pending" },
    notes: { type: String },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

export const Followup = models.Followup || model("Followup", FollowupSchema);
