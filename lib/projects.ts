import { Types } from "mongoose";
import { cookies } from "next/headers";

import { connectToDatabase } from "@/lib/mongodb";
import { PROJECT_FIELDS, type ProjectProfile } from "@/lib/project-fields";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { ColdEmail } from "@/models/ColdEmail";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Project } from "@/models/Project";
import { Source } from "@/models/Source";

export const ACTIVE_PROJECT_COOKIE = "activeProjectId";

export const activeCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  secure: process.env.NODE_ENV === "production",
};

const DEFAULT_PROJECT = {
  businessName: "Hari Bhusal",
  productName: "Web & App Development Services",
  companyName: "Hari Bhusal",
  website: "https://www.haribhusal.com.np/",
  address: "Kathmandu, Nepal (works remotely with clients worldwide)",
  email: "bhusalhari89@gmail.com",
  senderName: "Hari Bhusal",
  description:
    "Senior Next.js Architect & Full-Stack Engineer with 8+ years of experience in the Next.js ecosystem (Server Components, SSR/ISR, API routes), Node.js and MongoDB, plus UI/UX (Figma) and graphic design. Builds fast, accessible, SEO-optimized web applications end to end: architecture, design, development, hosting and maintenance.",
  services:
    "Web application development (Next.js, React, Node.js, MongoDB); SaaS, dashboards, CRMs and e-commerce; UI/UX design and Figma-to-code; headless CMS (Strapi); performance, SEO and Core Web Vitals; graphic design and branding; maintenance and consulting.",
  targetAudience: "Small businesses, startups and agencies worldwide that need software, web/app development, design or digital marketing help.",
  uniqueSellingPoints:
    "Real estate, education, restaurant/CRM, B2B e-commerce, LMS and public-health dashboard projects delivered end to end.",
  tone: "Professional, concise, specific to the recipient's business — not generic spam. Offer a low-pressure next step.",
};

declare global {
  var __projectsReady: Promise<void> | undefined;
}

async function migrateLegacyData() {
  const existing = await Project.findOne().sort({ createdAt: 1 });
  const defaultProject = existing || (await Project.create(DEFAULT_PROJECT));
  const projectId = defaultProject._id;
  const missing = { projectId: { $exists: false } };

  await Promise.all(
    [Lead, Source, Followup, ColdEmail].map((m) => m.collection.updateMany(missing, { $set: { projectId } })),
  );

  const settings = AiOutreachSettings.collection;
  const legacySettings = await settings.find(missing).sort({ createdAt: 1 }).toArray();
  if (legacySettings.length) {
    const alreadyHas = await settings.findOne({ projectId });
    const [keep, ...extra] = legacySettings;
    if (!alreadyHas) {
      await settings.updateOne({ _id: keep._id }, { $set: { projectId } });
    } else {
      extra.unshift(keep);
    }
    if (extra.length) {
      await settings.deleteMany({ _id: { $in: extra.map((doc) => doc._id) } });
    }
  }
}

// Leads emailed before lastContactedAt existed: take the date from their latest sent cold email.
async function backfillLastContacted() {
  const sent = await ColdEmail.aggregate([
    { $match: { status: "sent" } },
    { $group: { _id: "$leadId", at: { $max: "$sentAt" } } },
  ]);
  if (!sent.length) return;
  await Lead.bulkWrite(
    sent.map((row) => ({
      updateOne: {
        filter: { _id: row._id, lastContactedAt: { $exists: false } },
        update: { $set: { lastContactedAt: row.at || new Date() } },
      },
    })),
  );
}

export function ensureProjects() {
  if (!globalThis.__projectsReady) {
    globalThis.__projectsReady = migrateLegacyData().then(backfillLastContacted).catch((error) => {
      globalThis.__projectsReady = undefined;
      throw error;
    });
  }
  return globalThis.__projectsReady;
}

export function toProjectProfile(doc: Record<string, unknown>): ProjectProfile {
  const profile = { id: String(doc._id), disabled: doc.disabled === true, isDemo: doc.isDemo === true } as ProjectProfile;
  for (const field of PROJECT_FIELDS) {
    profile[field] = typeof doc[field] === "string" ? (doc[field] as string) : "";
  }
  return profile;
}

export async function listProjects(): Promise<ProjectProfile[]> {
  await connectToDatabase();
  await ensureProjects();
  const docs = await Project.find().sort({ createdAt: 1 }).lean();
  return docs.map((doc) => toProjectProfile(doc as Record<string, unknown>));
}

export async function getActiveProject(): Promise<ProjectProfile> {
  await connectToDatabase();
  await ensureProjects();

  const cookieStore = await cookies();
  const id = cookieStore.get(ACTIVE_PROJECT_COOKIE)?.value;
  if (id && Types.ObjectId.isValid(id)) {
    const found = await Project.findById(id).lean();
    if (found) {
      return toProjectProfile(found as Record<string, unknown>);
    }
  }

  let first = await Project.findOne().sort({ createdAt: 1 }).lean();
  if (!first) {
    globalThis.__projectsReady = undefined;
    await ensureProjects();
    first = await Project.findOne().sort({ createdAt: 1 }).lean();
  }
  if (!first) {
    throw new Error("No project available");
  }
  return toProjectProfile(first as Record<string, unknown>);
}

export async function getActiveProjectId() {
  const project = await getActiveProject();
  return new Types.ObjectId(project.id);
}
