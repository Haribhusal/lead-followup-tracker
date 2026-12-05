import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { PROJECT_FIELDS, type ProjectProfile } from "@/lib/project-fields";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { ColdEmail } from "@/models/ColdEmail";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Project } from "@/models/Project";
import { Source } from "@/models/Source";
import { User } from "@/models/User";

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
  // Projects created before ownership existed belong to the first admin.
  const firstAdmin = await User.findOne({ role: "admin" }).sort({ createdAt: 1 }).select("_id").lean();
  if (firstAdmin) {
    await Project.collection.updateMany(
      { $or: [{ createdBy: { $exists: false } }, { createdBy: null }] },
      { $set: { createdBy: firstAdmin._id } },
    );
  }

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

export type Viewer = { id: string; role: "admin" | "manager" | "member" };

/** The signed-in user, for server components and route handlers. */
export async function getViewer(): Promise<Viewer | null> {
  const session = await getServerSession(authOptions);
  const id = session?.user?.id;
  if (!id || !Types.ObjectId.isValid(id)) {
    return null;
  }
  return { id, role: session.user.role || "member" };
}

/**
 * Admins see every project. Everyone else sees only projects they created
 * or that an admin or the owner shared with them.
 */
export function projectAccessFilter(viewer: Viewer): Record<string, unknown> {
  if (viewer.role === "admin") {
    return {};
  }
  const userId = new Types.ObjectId(viewer.id);
  return { $or: [{ createdBy: userId }, { memberIds: userId }] };
}

/** Returns the project if the viewer may open it, otherwise null. */
export async function findAccessibleProject(viewer: Viewer, id: string) {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }
  await connectToDatabase();
  await ensureProjects();
  return Project.findOne({ _id: id, ...projectAccessFilter(viewer) }).lean();
}

export function canManageProject(viewer: Viewer, project: { createdBy?: unknown }) {
  return viewer.role === "admin" || (viewer.role === "manager" && String(project.createdBy) === viewer.id);
}

export async function listProjects(): Promise<ProjectProfile[]> {
  const viewer = await getViewer();
  if (!viewer) {
    return [];
  }
  await connectToDatabase();
  await ensureProjects();
  const docs = await Project.find(projectAccessFilter(viewer)).sort({ createdAt: 1 }).lean();
  return docs.map((doc) => toProjectProfile(doc as Record<string, unknown>));
}

/**
 * The project the viewer is working in. Falls back to their first project.
 * Signed-out users go to /login; users with no projects go to /no-access.
 */
export async function getActiveProject(): Promise<ProjectProfile> {
  const viewer = await getViewer();
  if (!viewer) {
    redirect("/login");
  }
  await connectToDatabase();
  await ensureProjects();
  const access = projectAccessFilter(viewer);

  const cookieStore = await cookies();
  const id = cookieStore.get(ACTIVE_PROJECT_COOKIE)?.value;
  if (id && Types.ObjectId.isValid(id)) {
    const found = await Project.findOne({ _id: id, ...access }).lean();
    if (found) {
      return toProjectProfile(found as Record<string, unknown>);
    }
  }

  let first = await Project.findOne(access).sort({ createdAt: 1 }).lean();
  if (!first && viewer.role === "admin") {
    globalThis.__projectsReady = undefined;
    await ensureProjects();
    first = await Project.findOne(access).sort({ createdAt: 1 }).lean();
  }
  if (!first) {
    redirect("/no-access");
  }
  return toProjectProfile(first as Record<string, unknown>);
}

export async function getActiveProjectId() {
  const project = await getActiveProject();
  return new Types.ObjectId(project.id);
}
