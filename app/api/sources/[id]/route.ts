import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUserId } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  await connectToDatabase();
  const source = await Source.findOne({ _id: id, uploadedBy: userId }).lean();
  if (!source) {
    return NextResponse.json({ success: false, message: "Source not found" }, { status: 404 });
  }

  const leadCount = await Lead.countDocuments({ sourceId: id });
  return NextResponse.json({ success: true, data: { ...source, leadCount } });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  await connectToDatabase();
  const source = await Source.findOne({ _id: id, uploadedBy: userId });
  if (!source) {
    return NextResponse.json({ success: false, message: "Source not found" }, { status: 404 });
  }

  await Lead.deleteMany({ sourceId: id });
  await Source.findByIdAndDelete(id);

  return NextResponse.json({ success: true });
}
