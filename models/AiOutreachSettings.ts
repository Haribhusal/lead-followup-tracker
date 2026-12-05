import { Schema, model, models, Types } from "mongoose";

const AiOutreachSettingsSchema = new Schema(
  {
    projectId: { type: Types.ObjectId, ref: "Project", required: true, unique: true },
    enabled: { type: Boolean, default: false },
    query: { type: String, default: "" },
    count: { type: Number, default: 5, min: 1, max: 20 },
    autoSendColdEmails: { type: Boolean, default: false },
    lastRunAt: { type: Date },
  },
  { timestamps: true },
);

export const AiOutreachSettings = models.AiOutreachSettings || model("AiOutreachSettings", AiOutreachSettingsSchema);
