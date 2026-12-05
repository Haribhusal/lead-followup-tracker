import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { auditLead, auditReportUrl } from "@/lib/website-audit";
import { Lead } from "@/models/Lead";
import { Project } from "@/models/Project";

/** Runs (or re-runs) the website audit for one lead of the current project. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const lead = await Lead.findOne({ _id: id, projectId }).select("website").lean();
  if (!lead) {
    return NextResponse.json({ success: false, message: "Lead not found" }, { status: 404 });
  }
  if (await Project.collection.findOne({ _id: projectId, isDemo: true })) {
    return NextResponse.json({ success: false, message: "Demo leads use sample websites that can't be checked" }, { status: 400 });
  }
  if (typeof lead.website !== "string" || !lead.website.trim()) {
    return NextResponse.json({ success: false, message: "This lead has no website to audit" }, { status: 400 });
  }

  const audit = await auditLead(id, lead.website);
  return NextResponse.json({ success: true, data: { audit, reportUrl: auditReportUrl(id) } });
}
