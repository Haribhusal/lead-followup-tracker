import { Schema, model, models, Types } from "mongoose";

const ColdEmailSchema = new Schema(
  {
    projectId: { type: Types.ObjectId, ref: "Project", required: true, index: true },
    leadId: { type: Types.ObjectId, ref: "Lead", required: true, index: true },
    to: { type: String, required: true },
    subject: { type: String, required: true },
    // Empty for a queued follow-up: it is written by AI when it falls due.
    body: { type: String, default: "" },
    // pending = waiting for review; queued = approved, sent by the outreach worker at scheduledFor;
    // skipped = cancelled automatically (lead replied, unsubscribed, project disabled...).
    status: {
      type: String,
      enum: ["pending", "queued", "sent", "discarded", "failed", "skipped"],
      default: "pending",
      index: true,
    },
    // reply = an answer to the lead's reply (reply assistant); never followed up automatically.
    kind: { type: String, enum: ["outreach", "reply"], default: "outreach" },
    step: { type: Number, default: 0 }, // 0 = first email, 1+ = follow-up number
    scheduledFor: { type: Date, index: true },
    messageId: { type: String, index: true },
    inReplyTo: { type: String },
    sentAt: { type: Date },
    error: { type: String },
  },
  { timestamps: true },
);

export const ColdEmail = models.ColdEmail || model("ColdEmail", ColdEmailSchema);
