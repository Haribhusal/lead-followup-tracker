import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserId } from "@/lib/api-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";

const createSchema = z.object({
  sourceId: z.string(),
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  company: z.string().optional(),
  industry: z.string().optional(),
  website: z.string().optional(),
  location: z.string().optional(),
  tags: z.array(z.string()).optional(),
  customFields: z.record(z.string(), z.any()).optional(),
  status: z.enum(["new", "contacted", "qualified", "proposal", "negotiation", "won", "lost"]).optional(),
  sentiment: z.enum(["positive", "neutral", "negative", "unknown"]).optional(),
});

export async function GET(req: NextRequest) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const searchParams = req.nextUrl.searchParams;
  const q = searchParams.get("q")?.trim();
  const status = searchParams.get("status");
  const sentiment = searchParams.get("sentiment");
  const sourceId = searchParams.get("source");
  const page = Number(searchParams.get("page") || 1);
  const limit = Math.min(Number(searchParams.get("limit") || 20), 100);

  const filter: Record<string, unknown> = { projectId };

  if (q) {
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { phone: { $regex: q, $options: "i" } },
      { company: { $regex: q, $options: "i" } },
      { location: { $regex: q, $options: "i" } },
    ];
  }

  if (status) {
    filter.status = status;
  }
  if (sentiment) {
    filter.sentiment = sentiment;
  }
  if (sourceId && Types.ObjectId.isValid(sourceId)) {
    filter.sourceId = new Types.ObjectId(sourceId);
  }

  const [data, total] = await Promise.all([
    Lead.find(filter)
      .populate("sourceId", "name type")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Lead.countDocuments(filter),
  ]);

  return NextResponse.json({ success: true, data, meta: { total, page, limit } });
}

export async function POST(req: NextRequest) {
  const userId = await getAuthUserId(req);
  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Invalid payload", errors: parsed.error.flatten() }, { status: 400 });
  }

  await connectToDatabase();
  const projectId = await getActiveProjectId();
  if (!Types.ObjectId.isValid(parsed.data.sourceId) || !(await Source.exists({ _id: parsed.data.sourceId, projectId }))) {
    return NextResponse.json({ success: false, message: "Source not found in this project" }, { status: 400 });
  }
  const lead = await Lead.create({ ...parsed.data, projectId });
  return NextResponse.json({ success: true, data: lead }, { status: 201 });
}
