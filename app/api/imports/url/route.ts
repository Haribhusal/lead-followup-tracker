import { NextRequest, NextResponse } from "next/server";

import { getAuthUserId } from "@/lib/api-auth";
import { normalizeRows } from "@/lib/imports";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { safeFetch } from "@/lib/safe-fetch";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";

export async function POST(req: NextRequest) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { name, url, mapping } = body;

  if (!name || !url) {
    return NextResponse.json({ success: false, message: "name and url are required" }, { status: 400 });
  }

  let data: unknown;
  try {
    const response = await safeFetch(String(url), { accept: "application/json" });
    if (!response.ok) {
      return NextResponse.json({ success: false, message: "Failed to fetch URL" }, { status: 400 });
    }
    data = JSON.parse(response.text);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch URL";
    return NextResponse.json({ success: false, message }, { status: 400 });
  }

  const leads = Array.isArray(data) ? data : (data as { leads?: unknown })?.leads;
  if (!Array.isArray(leads)) {
    return NextResponse.json({ success: false, message: "URL must return an array or { leads: [] }" }, { status: 400 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const rows = normalizeRows(leads, mapping);

  const source = await Source.create({
    projectId,
    name,
    type: "url",
    url,
    uploadedBy: userId,
  });

  const docs = rows.map((row) => ({ ...row, projectId, sourceId: source._id }));
  if (docs.length) {
    await Lead.insertMany(docs);
  }

  return NextResponse.json({ success: true, data: { sourceId: source._id, imported: docs.length } }, { status: 201 });
}
