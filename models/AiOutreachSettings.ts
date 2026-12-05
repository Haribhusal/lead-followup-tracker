import { Schema, model, models, Types } from "mongoose";

const AiOutreachSettingsSchema = new Schema(
  {
    projectId: { type: Types.ObjectId, ref: "Project", required: true, unique: true },
    enabled: { type: Boolean, default: false },
    query: { type: String, default: "" },
    count: { type: Number, default: 5, min: 1, max: 20 },
    // New projects start in review mode; turn auto-send on once the drafts look right.
    autoSendColdEmails: { type: Boolean, default: false },
    dailySendLimit: { type: Number, default: 30, min: 1, max: 500 },
    minutesBetweenSends: { type: Number, default: 3, min: 0, max: 120 },
    followupsEnabled: { type: Boolean, default: true },
    followupDelayDays: { type: Number, default: 3, min: 1, max: 30 },
    maxFollowups: { type: Number, default: 2, min: 0, max: 5 },
    lastRunAt: { type: Date },
  },
  { timestamps: true },
);

export const AiOutreachSettings = models.AiOutreachSettings || model("AiOutreachSettings", AiOutreachSettingsSchema);
