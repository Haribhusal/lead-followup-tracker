import { Schema, model, models, Types } from "mongoose";

const ColdEmailSchema = new Schema(
  {
    projectId: { type: Types.ObjectId, ref: "Project", required: true, index: true },
    leadId: { type: Types.ObjectId, ref: "Lead", required: true, index: true },
    to: { type: String, required: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    status: { type: String, enum: ["pending", "sent", "discarded", "failed"], default: "pending", index: true },
    sentAt: { type: Date },
    error: { type: String },
    // 0 = first cold email, 1+ = follow-up steps in the sequence.
    step: { type: Number, default: 0, index: true },
    // The email this one follows up on (unset for the first cold email).
    previousEmailId: { type: Schema.Types.ObjectId, ref: "ColdEmail", index: true },
    // SMTP Message-ID of the sent email, so follow-ups thread under it in the lead's inbox.
    messageId: { type: String },
  },
  { timestamps: true },
);

export const ColdEmail = models.ColdEmail || model("ColdEmail", ColdEmailSchema);
