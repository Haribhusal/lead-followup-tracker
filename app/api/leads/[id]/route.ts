import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUserId } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { Lead } from "@/models/Lead";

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
  const projectId = await getActiveProjectId();
  const lead = await Lead.findOne({ _id: id, projectId }).populate("sourceId", "name type description").lean();
  if (!lead) {
    return NextResponse.json({ success: false, message: "Lead not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: lead });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  const body = await req.json();
  delete body.projectId;
  delete body.sourceId;

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const lead = await Lead.findOneAndUpdate({ _id: id, projectId }, body, { new: true, runValidators: true });
  if (!lead) {
    return NextResponse.json({ success: false, message: "Lead not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: lead });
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
  const projectId = await getActiveProjectId();
  await Lead.findOneAndDelete({ _id: id, projectId });

  return NextResponse.json({ success: true });
}
