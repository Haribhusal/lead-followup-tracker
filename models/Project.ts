import { Schema, model, models, Types } from "mongoose";

const ProjectSchema = new Schema(
  {
    businessName: { type: String, required: true, trim: true },
    productName: { type: String, default: "", trim: true },
    companyName: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    senderName: { type: String, default: "", trim: true },
    description: { type: String, default: "" },
    services: { type: String, default: "" },
    targetAudience: { type: String, default: "" },
    uniqueSellingPoints: { type: String, default: "" },
    tone: { type: String, default: "" },
    signature: { type: String, default: "" },
    // A disabled project keeps its data but is skipped by AI lead finding and email sending.
    disabled: { type: Boolean, default: false },
    createdBy: { type: Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const Project = models.Project || model("Project", ProjectSchema);
