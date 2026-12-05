import Papa from "papaparse";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProject } from "@/lib/projects";
import { Lead } from "@/models/Lead";

// Neutralise spreadsheet formula injection (cells starting with = + - @).
const safe = (value: unknown) => {
  const text = value == null ? "" : String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
};

const date = (value: unknown) => (value ? new Date(value as string).toISOString().slice(0, 10) : "");

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();
  const project = await getActiveProject();
  const leads = await Lead.find({ projectId: project.id }).populate("sourceId", "name").sort({ createdAt: -1 }).lean();

  const rows = leads.map((lead) => ({
    Name: safe(lead.name),
    Company: safe(lead.company),
    Email: safe(lead.email),
    Phone: safe(lead.phone),
    Website: safe(lead.website),
    Industry: safe(lead.industry),
    Location: safe(lead.location),
    Status: safe(lead.status),
    Sentiment: safe(lead.sentiment),
    "AI fit (1-10)": lead.score ?? "",
    "Fit reason": safe(lead.scoreReason),
    "Last contacted": date(lead.lastContactedAt),
    Replied: date(lead.repliedAt),
    "Reply snippet": safe(lead.replySnippet),
    Source: safe((lead.sourceId as { name?: string } | null)?.name),
    Tags: safe(Array.isArray(lead.tags) ? lead.tags.join(", ") : ""),
    Created: date(lead.createdAt),
  }));

  const csv = Papa.unparse(rows);
  const slug = project.businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "leads";
  return new NextResponse(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
