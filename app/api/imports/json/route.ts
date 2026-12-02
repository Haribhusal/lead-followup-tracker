import { NextRequest, NextResponse } from "next/server";

import { getAuthUserId } from "@/lib/api-auth";
import { normalizeRows } from "@/lib/imports";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";

export async function POST(req: NextRequest) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { name, mapping } = body;
  const leads = Array.isArray(body.leads) ? body.leads : body.leads?.leads;

  if (!name || !Array.isArray(leads)) {
    return NextResponse.json({ success: false, message: "name and leads are required" }, { status: 400 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const rows = normalizeRows(leads, mapping);

  const source = await Source.create({
    projectId,
    name,
    type: "json",
    fileType: "application/json",
    uploadedBy: userId,
    columnMapping: Object.entries(mapping || {}).map(([uploadedColumn, systemField]) => ({ uploadedColumn, systemField })),
  });

  const docs = rows.map((row) => ({ ...row, projectId, sourceId: source._id }));
  if (docs.length) {
    await Lead.insertMany(docs);
  }

  return NextResponse.json({ success: true, data: { sourceId: source._id, imported: docs.length } }, { status: 201 });
}
