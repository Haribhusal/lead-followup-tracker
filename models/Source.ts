import { Schema, model, models, Types } from "mongoose";

const SourceSchema = new Schema(
  {
    projectId: { type: Types.ObjectId, ref: "Project", required: true, index: true },
    name: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: ["csv", "excel", "json", "api", "url", "manual"],
    },
    fileType: { type: String },
    url: { type: String },
    description: { type: String },
    columnMapping: {
      type: [
        {
          uploadedColumn: { type: String, required: true },
          systemField: { type: String, required: true },
        },
      ],
      default: [],
    },
    uploadedBy: { type: Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

export const Source = models.Source || model("Source", SourceSchema);
