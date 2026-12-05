import Link from "next/link";

import { LeadTable } from "@/components/leads/lead-table";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { auditReportUrl, type WebsiteAudit } from "@/lib/website-audit";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";

function auditFields(id: string, audit: WebsiteAudit | undefined) {
  if (!audit) return {};
  return { auditScore: audit.score, auditIssues: audit.issues.slice(0, 3).map((i) => i.title), auditUrl: auditReportUrl(id) };
}

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const leads = await Lead.find({ projectId }).populate("sourceId", "name").sort({ createdAt: -1 }).limit(500).lean();
  const leadIds = leads.map((lead) => lead._id);
  const followups = await Followup.find({ leadId: { $in: leadIds } }).sort({ date: -1 }).lean();
  const latestFollowupByLead = new Map<string, { id?: string; status?: string; notes?: string; date?: string }>();

  for (const followup of followups) {
    const key = String(followup.leadId);
    if (latestFollowupByLead.has(key)) {
      continue;
    }
    latestFollowupByLead.set(key, {
      id: String(followup._id),
      status: followup.status ? String(followup.status) : undefined,
      notes: followup.notes ? String(followup.notes) : undefined,
      date: followup.date ? new Date(followup.date).toLocaleString() : undefined,
    });
  }

  const safeLeads = leads.map((lead) => {
    const source = lead.sourceId as { name?: unknown } | null | undefined;
    const customFields = (lead.customFields || {}) as Record<string, unknown>;
    const rawName = String(lead.name || "");
    const companyName = lead.company ? String(lead.company) : undefined;
    const titleFromCustom =
      typeof customFields.title === "string" && customFields.title.trim() ? customFields.title.trim() : undefined;
    const isGeneratedName = /^lead\s+\d+$/i.test(rawName);
    const tags: unknown[] = Array.isArray(lead.tags) ? lead.tags : [];
    const categoryFromTags = tags.find((item: unknown) => typeof item === "string" && item.trim());
    const industry =
      (lead.industry ? String(lead.industry) : undefined) ||
      (typeof customFields.categoryName === "string" ? customFields.categoryName : undefined) ||
      (typeof customFields.category === "string" ? customFields.category : undefined) ||
      (categoryFromTags ? String(categoryFromTags) : undefined);

    const totalScore =
      typeof customFields.rating === "number"
        ? customFields.rating
        : typeof customFields.totalScore === "number"
          ? customFields.totalScore
          : typeof customFields.totalscore === "number"
            ? customFields.totalscore
            : undefined;

    const reviewsCount =
      typeof customFields.reviewsCount === "number"
        ? customFields.reviewsCount
        : typeof customFields.reviewscount === "number"
          ? customFields.reviewscount
          : undefined;

    const website =
      (lead.website ? String(lead.website) : undefined) ||
      (typeof customFields.url === "string" ? customFields.url : undefined);

    const location =
      (lead.location ? String(lead.location) : undefined) ||
      [customFields.street, customFields.city, customFields.state, customFields.countryCode]
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => String(item))
        .join(", ") ||
      undefined;
    const latestFollowup = latestFollowupByLead.get(String(lead._id));

    return {
      _id: String(lead._id),
      name: isGeneratedName ? titleFromCustom || companyName || rawName : rawName,
      email: lead.email ? String(lead.email) : undefined,
      phone: lead.phone ? String(lead.phone) : undefined,
      company: companyName,
      category: industry,
      rating: typeof totalScore === "number" ? totalScore.toFixed(1) : undefined,
      reviewsCount: typeof reviewsCount === "number" ? String(reviewsCount) : undefined,
      score: typeof lead.score === "number" ? lead.score : undefined,
      scoreReason: lead.scoreReason ? String(lead.scoreReason) : undefined,
      repliedAt: lead.repliedAt ? new Date(lead.repliedAt).toLocaleDateString() : undefined,
      replySnippet: lead.replySnippet ? String(lead.replySnippet) : undefined,
      ...auditFields(String(lead._id), lead.audit as WebsiteAudit | undefined),
      location,
      website,
      status: String(lead.status || "new"),
      sentiment: String(lead.sentiment || "unknown"),
      followupId: latestFollowup?.id,
      followupStatus: latestFollowup?.status || "pending",
      followupNotes: latestFollowup?.notes,
      followupDate: latestFollowup?.date,
      sourceName: source?.name ? String(source.name) : undefined,
      updatedAt: lead.updatedAt ? new Date(lead.updatedAt).toLocaleDateString() : undefined,
      customFieldsText: Object.keys(customFields).length ? JSON.stringify(customFields, null, 2) : undefined,
    };
  });

  return (
    <main className="space-y-6">
      <PageHeader
        title="Leads"
        description="Search, filter and follow up on every lead in this project."
        actions={
          <>
            {/* Plain link, not <Link>: the browser downloads the CSV the route returns. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/leads/export" className={buttonVariants({ variant: "secondary" })}>
              Export CSV
            </a>
            <Link href="/sources" className={buttonVariants()}>
              Import leads
            </Link>
          </>
        }
      />

      <Card>
        <CardContent>
          <LeadTable leads={safeLeads} />
        </CardContent>
      </Card>
    </main>
  );
}
