import { NextRequest, NextResponse } from "next/server";

import { getAuthUserId } from "@/lib/api-auth";
import { normalizeRows, parseExcelBuffer } from "@/lib/imports";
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
  const { name, base64File, mapping } = body;

  if (!name || !base64File) {
    return NextResponse.json({ success: false, message: "name and base64File are required" }, { status: 400 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();

  const binary = Buffer.from(base64File, "base64");
  const rows = normalizeRows(parseExcelBuffer(binary.buffer), mapping);

  const source = await Source.create({
    projectId,
    name,
    type: "excel",
    fileType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    uploadedBy: userId,
  });

  const docs = rows.map((row) => ({ ...row, projectId, sourceId: source._id }));
  if (docs.length) {
    await Lead.insertMany(docs);
  }

  return NextResponse.json({ success: true, data: { sourceId: source._id, imported: docs.length } }, { status: 201 });
}
