import { Schema, model, models, Types } from "mongoose";

const LeadSchema = new Schema(
  {
    projectId: { type: Types.ObjectId, ref: "Project", required: true, index: true },
    sourceId: { type: Types.ObjectId, ref: "Source", required: true, index: true },
    name: { type: String, required: true, index: true },
    email: { type: String, index: true },
    phone: { type: String, index: true },
    company: { type: String, index: true },
    industry: { type: String },
    website: { type: String },
    location: { type: String, index: true },
    tags: { type: [String], default: [] },
    customFields: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ["new", "contacted", "qualified", "proposal", "negotiation", "won", "lost"],
      default: "new",
      index: true,
    },
    sentiment: {
      type: String,
      enum: ["positive", "neutral", "negative", "unknown"],
      default: "unknown",
      index: true,
    },
    score: { type: Number, min: 1, max: 10, index: true }, // AI fit score
    scoreReason: { type: String },
    lastContactedAt: { type: Date },
    repliedAt: { type: Date, index: true },
    replySnippet: { type: String },
    audit: { type: Schema.Types.Mixed }, // WebsiteAudit from lib/website-audit.ts
  },
  { timestamps: true },
);

LeadSchema.index({ name: "text", email: "text", phone: "text", company: "text", location: "text" });

export const Lead = models.Lead || model("Lead", LeadSchema);
