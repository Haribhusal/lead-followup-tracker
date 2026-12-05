import { Schema, model, models, Types } from "mongoose";

// Inbox messages already processed by reply detection, so each is handled once.
const InboundMessageSchema = new Schema(
  {
    messageId: { type: String, required: true, unique: true },
    from: { type: String, default: "" },
    kind: { type: String, enum: ["reply", "bounce", "ignored"], default: "ignored" },
    leadId: { type: Types.ObjectId, ref: "Lead" },
    projectId: { type: Types.ObjectId, ref: "Project" },
    receivedAt: { type: Date },
  },
  { timestamps: true },
);

export const InboundMessage = models.InboundMessage || model("InboundMessage", InboundMessageSchema);
