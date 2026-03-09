import { Schema, model, models, Types } from "mongoose";

const NoteSchema = new Schema(
  {
    leadId: { type: Types.ObjectId, ref: "Lead", required: true, index: true },
    content: { type: String, required: true },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

export const Note = models.Note || model("Note", NoteSchema);
