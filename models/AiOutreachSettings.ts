import { Schema, model, models, Types } from "mongoose";

const AiOutreachSettingsSchema = new Schema(
  {
    projectId: { type: Types.ObjectId, ref: "Project", required: true, unique: true },
    enabled: { type: Boolean, default: false },
    query: { type: String, default: "" },
    count: { type: Number, default: 5, min: 1, max: 20 },
    autoSendColdEmails: { type: Boolean, default: true },
    lastRunAt: { type: Date },
    followUpEnabled: { type: Boolean, default: true },
    followUpDelayDays: { type: Number, default: 3, min: 1, max: 30 },
    followUpMaxSteps: { type: Number, default: 2, min: 1, max: 5 },
    autoSendFollowUps: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const AiOutreachSettings = models.AiOutreachSettings || model("AiOutreachSettings", AiOutreachSettingsSchema);
