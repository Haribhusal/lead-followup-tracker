import { Types } from "mongoose";
import { z } from "zod";

import { CLAUDE_MODEL, extractJson, getAnthropicClient, responseText } from "@/lib/anthropic";
import { escapeHtml, sendMail } from "@/lib/mailer";
import { connectToDatabase } from "@/lib/mongodb";
import { normalizeEmail } from "@/lib/outreach";
import { buildSenderProfile, type ProjectProfile } from "@/lib/project-fields";
import { auditEmailSnippet, auditLead, type WebsiteAudit } from "@/lib/website-audit";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { ColdEmail } from "@/models/ColdEmail";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";
import { Suppression } from "@/models/Suppression";

const foundLeadSchema = z.object({
  name: z.string(),
  company: z.string().optional().default(""),
  industry: z.string().optional().default(""),
  website: z.string().optional().default(""),
  email: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  location: z.string().optional().default(""),
  notes: z.string().optional().default(""),
  coldEmailSubject: z.string().optional().default(""),
  coldEmailBody: z.string().optional().default(""),
  score: z.coerce.number().optional(),
  scoreReason: z.string().optional().default(""),
});

const foundLeadsSchema = z.array(foundLeadSchema);

async function getOrCreateAiSource(projectId: Types.ObjectId, uploadedBy: string) {
  const existing = await Source.findOne({ name: "AI Lead Finder", projectId });
  if (existing) {
    return existing;
  }
  return Source.create({
    projectId,
    name: "AI Lead Finder",
    type: "api",
    description: "Leads discovered via Claude with web search",
    uploadedBy,
  });
}

function renderSummaryEmailHtml(leads: Array<z.infer<typeof foundLeadSchema>>, query: string, projectName: string) {
  const cell = (value: string) => `<td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(value)}</td>`;
  const rows = leads
    .map((lead) => `<tr>${[lead.name, lead.company, lead.industry, lead.website, lead.email, lead.phone, lead.location].map(cell).join("")}</tr>`)
    .join("");
  const head = ["Name", "Company", "Industry", "Website", "Email", "Phone", "Location"]
    .map((label) => `<th style="padding:8px;border:1px solid #e5e7eb;text-align:left;">${label}</th>`)
    .join("");

  return `
    <div style="font-family:sans-serif;">
      <h2>New AI-found leads for ${escapeHtml(projectName)}</h2>
      <p>Search criteria: <em>${escapeHtml(query)}</em></p>
      <table style="border-collapse:collapse;width:100%;">
        <thead><tr>${head}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

export type AiLeadFindResult = {
  leads: Awaited<ReturnType<typeof Lead.insertMany>>;
  coldEmailsDrafted: number;
  coldEmailsSent: number;
  emailed: boolean;
  emailError?: string;
};

export async function findLeadsWithAi(options: {
  project: ProjectProfile;
  query: string;
  count: number;
  requestedByUserId: string;
  notifyEmail?: string;
}): Promise<AiLeadFindResult> {
  const { project, query, count, requestedByUserId, notifyEmail } = options;
  if (project.disabled) {
    throw new Error(`"${project.businessName}" is disabled. Turn it on in Projects to find leads and send emails.`);
  }
  const projectId = new Types.ObjectId(project.id);
  const signer = project.senderName || project.businessName;

  const anthropic = getAnthropicClient();
  const message = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 16000,
    tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 6 }],
    messages: [
      {
        role: "user",
        content: `You are a B2B lead researcher and outreach copywriter working on behalf of this business:

${buildSenderProfile(project)}

Use web search to find ${count} real, currently operating companies or contacts that would be good customers for
this business and match this criteria:

"${query}"

For each one, gather whatever of the following is publicly available: a contact or business name,
company name, industry, website, public contact email, public phone number, and location (city/region/country).
Do not invent details — if something isn't publicly available, leave it as an empty string. In "notes",
briefly say why this lead fits the criteria and where the information came from.

If (and only if) you found a public email for the lead, also write a short, warm, personal email
FROM the business above TO this lead. It must read like a genuine note from one person to another, not a sales
template: open with something concrete and real you noticed about their business/website/industry (a sincere
compliment or observation), mention one specific way the business's products or services could help them, and end
with a friendly, no-pressure question. Avoid hype, buzzwords and generic phrases like "I hope this email finds you
well" or "I came across your company". Sign it as ${signer}${project.signature ? " using the email signature from the profile" : " with the contact email and website from the profile"}.
Keep it under 150 words. Put the subject line in "coldEmailSubject" and the full email body (plain text, not HTML)
in "coldEmailBody". If no email was found for a lead, leave both of those fields as empty strings.
Do not add an unsubscribe line — the app appends one automatically.

Rate each lead's fit for this business from 1 (poor) to 10 (excellent) in "score", based on how well they match
the criteria and how likely they are to need these services, with a one-sentence reason in "scoreReason".

When you are done researching, respond with ONLY a single fenced json code block containing a JSON array
of exactly this shape, and nothing else after it:

\`\`\`json
[
  { "name": "", "company": "", "industry": "", "website": "", "email": "", "phone": "", "location": "", "notes": "", "coldEmailSubject": "", "coldEmailBody": "", "score": 7, "scoreReason": "" }
]
\`\`\``,
      },
    ],
  });

  if (message.stop_reason === "max_tokens") {
    console.warn("[ai-lead-find] reply hit max_tokens; keeping the complete leads it wrote");
  }

  const foundLeads = foundLeadsSchema.parse(extractJson(responseText(message)));

  const usableLeads = foundLeads
    .map((lead) => ({ ...lead, name: lead.name.trim() || lead.company.trim() }))
    .filter((lead) => lead.name);

  if (usableLeads.length === 0) {
    throw new Error("AI did not return any usable leads");
  }

  await connectToDatabase();

  const emailCandidates = usableLeads.map((l) => l.email.trim().toLowerCase()).filter(Boolean);
  const websiteCandidates = usableLeads.map((l) => l.website.trim()).filter(Boolean);
  // Emails are checked across ALL projects (so two projects never cold-email the same person) and against the
  // do-not-contact list; websites only within this project.
  const emailRegexes = emailCandidates.map((e) => new RegExp(`^${e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"));
  const [emailMatches, websiteMatches, suppressed] = await Promise.all([
    emailRegexes.length ? Lead.find({ email: { $in: emailRegexes } }).select("email").lean() : [],
    websiteCandidates.length ? Lead.find({ projectId, website: { $in: websiteCandidates } }).select("website").lean() : [],
    emailCandidates.length ? Suppression.find({ email: { $in: emailCandidates } }).select("email").lean() : [],
  ]);
  const existingEmails = new Set([
    ...emailMatches.map((l) => (typeof l.email === "string" ? normalizeEmail(l.email) : "")),
    ...suppressed.map((s) => String(s.email)),
  ]);
  const existingWebsites = new Set(websiteMatches.map((l) => (typeof l.website === "string" ? l.website : "")));

  const freshLeads = usableLeads.filter((lead) => {
    const email = lead.email.trim().toLowerCase();
    const website = lead.website.trim();
    if (email && existingEmails.has(email)) return false;
    if (website && existingWebsites.has(website)) return false;
    return true;
  });

  if (freshLeads.length === 0) {
    throw new Error("All AI-found leads already exist (in this or another project) or are on the do-not-contact list");
  }

  const source = await getOrCreateAiSource(projectId, requestedByUserId);

  let created: Awaited<ReturnType<typeof Lead.insertMany>>;
  try {
    created = await Lead.insertMany(
      freshLeads.map((lead) => ({
        projectId,
        sourceId: source._id,
        name: lead.name,
        email: lead.email || undefined,
        phone: lead.phone || undefined,
        company: lead.company || undefined,
        industry: lead.industry || undefined,
        website: lead.website || undefined,
        location: lead.location || undefined,
        tags: ["ai-found"],
        customFields: {
          notes: lead.notes,
          query,
          coldEmailSubject: lead.coldEmailSubject,
          coldEmailBody: lead.coldEmailBody,
        },
        status: "new",
        sentiment: "unknown",
        score: typeof lead.score === "number" && lead.score >= 1 ? Math.min(10, Math.round(lead.score)) : undefined,
        scoreReason: lead.scoreReason || undefined,
      })),
      { ordered: false },
    );
  } catch (error) {
    const err = error as { insertedDocs?: typeof created };
    created = err.insertedDocs ?? [];
  }

  const outreachSettings = await AiOutreachSettings.findOne({ projectId });
  const autoSend = outreachSettings?.autoSendColdEmails ?? false;

  // Audit each new lead's website (rule-based, no AI tokens), a few at a time. Findings go into the email's P.S.
  const audits = new Map<string, WebsiteAudit>();
  const withSites = created.filter((doc) => typeof doc.website === "string" && doc.website.trim());
  for (let i = 0; i < withSites.length; i += 4) {
    await Promise.all(
      withSites.slice(i, i + 4).map(async (doc) => {
        const audit = await auditLead(String(doc._id), String(doc.website)).catch(() => null);
        if (audit) audits.set(String(doc._id), audit);
      }),
    );
  }

  let coldEmailsDrafted = 0;
  let coldEmailsQueued = 0;
  for (const doc of created) {
    const email = typeof doc.email === "string" ? doc.email.trim() : "";
    const customFields = doc.customFields as Record<string, unknown> | undefined;
    const draft = typeof customFields?.coldEmailBody === "string" ? customFields.coldEmailBody.trim() : "";
    const audit = audits.get(String(doc._id));
    const snippet = draft && audit ? auditEmailSnippet(String(doc._id), audit) : "";
    const body = snippet ? `${draft}\n\n${snippet}` : draft;
    if (!email || !body) {
      continue;
    }
    const subject =
      typeof customFields?.coldEmailSubject === "string" && customFields.coldEmailSubject.trim()
        ? customFields.coldEmailSubject.trim()
        : `A quick idea for ${doc.company || doc.name}`;

    // Auto-send queues the email; the outreach worker sends it with the daily cap and spacing applied.
    await ColdEmail.create({
      projectId,
      leadId: doc._id,
      to: email,
      subject,
      body,
      step: 0,
      status: autoSend ? "queued" : "pending",
      scheduledFor: autoSend ? new Date() : undefined,
    });
    coldEmailsDrafted += 1;
    if (autoSend) coldEmailsQueued += 1;
  }

  let emailed = false;
  let emailError: string | undefined;
  const recipient = notifyEmail || process.env.LEAD_NOTIFY_EMAIL || process.env.GMAIL_USER;
  if (recipient) {
    try {
      await sendMail({
        to: recipient,
        subject: `[${project.businessName}] ${freshLeads.length} new AI-found leads (${coldEmailsQueued}/${coldEmailsDrafted} emails queued to send)`,
        html: renderSummaryEmailHtml(freshLeads, query, project.businessName),
      });
      emailed = true;
    } catch (error) {
      console.error(error);
      emailError = error instanceof Error ? error.message : "Failed to send email";
    }
  }

  return { leads: created, coldEmailsDrafted, coldEmailsSent: coldEmailsQueued, emailed, emailError };
}
