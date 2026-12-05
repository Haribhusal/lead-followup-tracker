import { Types } from "mongoose";

import { connectToDatabase } from "@/lib/mongodb";
import { auditEmailSnippet, type AuditIssue, type WebsiteAudit } from "@/lib/website-audit";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { ColdEmail } from "@/models/ColdEmail";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Note } from "@/models/Note";
import { Project } from "@/models/Project";
import { Source } from "@/models/Source";

/**
 * Demo mode: a throwaway, always-disabled project filled with realistic sample data, so the UI can be judged
 * with "proper" data. Disabled means the AI finder and the outreach worker never touch it, and every email
 * address uses the reserved .example domain, so nothing can ever be sent to a real person.
 */

export const DEMO_RETURN_COOKIE = "demoReturnProjectId";

const DAY = 24 * 60 * 60 * 1000;

// Deterministic pseudo-random so every reseed looks the same.
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const DEMO_PROJECT = {
  businessName: "Pixel & Pine Studio (Demo)",
  productName: "Websites, SEO and branding for small businesses",
  companyName: "Pixel & Pine Studio",
  website: "https://pixelandpine.example",
  address: "Remote, worldwide",
  email: "hello@pixelandpine.example",
  phone: "",
  senderName: "Alex from Pixel & Pine",
  description:
    "A two-person web studio that builds fast, good-looking websites for local businesses: restaurants, clinics, salons and shops. Sample data for demo mode.",
  services: "Website design and development, local SEO, Google Business Profile setup, branding, website care plans.",
  targetAudience: "Local small businesses with no website, an outdated website or poor Google visibility.",
  uniqueSellingPoints: "Launch in 2 weeks, fixed prices, mobile-first, local SEO included.",
  tone: "Warm, friendly and specific. No hype.",
  bookingLink: "https://cal.pixelandpine.example/intro-call",
  pricing: "Website refresh from $1,800. New website from $2,500. Local SEO setup $450. Care plan $59/month.",
  signature: "",
  disabled: true,
  isDemo: true,
};

const QUERIES = [
  "Cafes and bakeries in Portland, OR with outdated or no website",
  "Dental and physio clinics in Austin, TX without online booking",
  "Hair salons and barbers in Manchester, UK with weak Google presence",
  "Independent gift and book shops in Melbourne without online store",
];

type Seed = { name: string; company: string; industry: string; location: string; q: number };

const LEADS: Seed[] = [
  { name: "Maya Chen", company: "Rise & Grind Coffee", industry: "Cafe", location: "Portland, OR", q: 0 },
  { name: "Tom Becker", company: "Becker's Bakehouse", industry: "Bakery", location: "Portland, OR", q: 0 },
  { name: "Lucia Romero", company: "Little Fern Cafe", industry: "Cafe", location: "Portland, OR", q: 0 },
  { name: "Owen Park", company: "Second Shot Espresso", industry: "Cafe", location: "Portland, OR", q: 0 },
  { name: "Priya Nair", company: "Crumb Theory", industry: "Bakery", location: "Portland, OR", q: 0 },
  { name: "Daniel Ortiz", company: "Morning Ritual Roasters", industry: "Cafe", location: "Portland, OR", q: 0 },
  { name: "Hannah Lee", company: "Sweet Alder Patisserie", industry: "Bakery", location: "Portland, OR", q: 0 },
  { name: "Grace Kim", company: "Hill Country Dental", industry: "Dental clinic", location: "Austin, TX", q: 1 },
  { name: "Marcus Hall", company: "Southpaw Physio", industry: "Physiotherapy", location: "Austin, TX", q: 1 },
  { name: "Elena Vasquez", company: "Bright Smile Family Dentistry", industry: "Dental clinic", location: "Austin, TX", q: 1 },
  { name: "Ryan Cooper", company: "Motion Lab Physical Therapy", industry: "Physiotherapy", location: "Austin, TX", q: 1 },
  { name: "Sofia Patel", company: "Lakeside Orthodontics", industry: "Dental clinic", location: "Austin, TX", q: 1 },
  { name: "James Wright", company: "Core Balance Physio", industry: "Physiotherapy", location: "Austin, TX", q: 1 },
  { name: "Aisha Rahman", company: "Pearl Dental Studio", industry: "Dental clinic", location: "Austin, TX", q: 1 },
  { name: "Liam O'Connor", company: "Northern Fade Barbers", industry: "Barber", location: "Manchester, UK", q: 2 },
  { name: "Chloe Evans", company: "Studio Bloom Hair", industry: "Hair salon", location: "Manchester, UK", q: 2 },
  { name: "Kwame Mensah", company: "Sharp Lines Barbershop", industry: "Barber", location: "Manchester, UK", q: 2 },
  { name: "Isla Murray", company: "The Colour Room", industry: "Hair salon", location: "Manchester, UK", q: 2 },
  { name: "Ben Foster", company: "Ancoats Grooming Co.", industry: "Barber", location: "Manchester, UK", q: 2 },
  { name: "Zara Ahmed", company: "Velvet & Vine Salon", industry: "Hair salon", location: "Manchester, UK", q: 2 },
  { name: "Noah Williams", company: "Paper Lantern Books", industry: "Bookshop", location: "Melbourne, AU", q: 3 },
  { name: "Mia Thompson", company: "Gumtree Gifts", industry: "Gift shop", location: "Melbourne, AU", q: 3 },
  { name: "Ethan Brown", company: "The Reading Nook", industry: "Bookshop", location: "Melbourne, AU", q: 3 },
  { name: "Olivia Martin", company: "Laneway Living Homewares", industry: "Gift shop", location: "Melbourne, AU", q: 3 },
  { name: "Jack Wilson", company: "Brunswick Comics & Games", industry: "Bookshop", location: "Melbourne, AU", q: 3 },
  { name: "Ava Taylor", company: "Wattle & Wren", industry: "Gift shop", location: "Melbourne, AU", q: 3 },
  { name: "Leo Garcia", company: "Fitzroy Paper Co.", industry: "Stationery shop", location: "Melbourne, AU", q: 3 },
  { name: "Ruby Clarke", company: "Hearth Kitchen", industry: "Restaurant", location: "Portland, OR", q: -1 },
  { name: "Samuel Green", company: "Greenfield Accounting", industry: "Accounting", location: "Austin, TX", q: -1 },
  { name: "Emma Scott", company: "Bloom Florist", industry: "Florist", location: "Manchester, UK", q: -1 },
  { name: "Henry Adams", company: "Adams & Sons Plumbing", industry: "Plumbing", location: "Austin, TX", q: -1 },
  { name: "Nina Kowalski", company: "Pilates Loft", industry: "Fitness studio", location: "Melbourne, AU", q: -1 },
  { name: "Oscar Reyes", company: "Taqueria Reyes", industry: "Restaurant", location: "Austin, TX", q: -1 },
  { name: "Lily Turner", company: "Paws & Claws Grooming", industry: "Pet grooming", location: "Manchester, UK", q: -1 },
  { name: "Arjun Mehta", company: "Spice Route Kitchen", industry: "Restaurant", location: "Melbourne, AU", q: -1 },
  { name: "Freya Hughes", company: "Little Acorns Nursery", industry: "Childcare", location: "Manchester, UK", q: -1 },
];

// [status, sentiment, replied?, reply text] — gives a believable funnel with matching replies.
const OUTCOMES: Array<[string, string, boolean, string]> = [
  ["won", "positive", true, "Yes! We'd love to get on Google properly. When could you start?"],
  ["won", "positive", true, "Hi Alex, thanks for the note! We've been meaning to redo the site for ages. Could you send a rough price?"],
  ["negotiation", "positive", true, "Thanks, I looked at the audit. The mobile issues are spot on. What would a refresh cost?"],
  ["proposal", "positive", true, "This is great timing. Our booking page keeps breaking. Free for a quick call Thursday?"],
  ["proposal", "positive", true, "Sounds interesting. Can you share a couple of examples of sites you've built for businesses like ours?"],
  ["qualified", "positive", true, "Love the idea of a care plan. Can we chat next week about what's included?"],
  ["qualified", "neutral", true, "Interesting, let me talk to my partner and get back to you next week."],
  ["contacted", "neutral", true, "Thanks. What would something like this usually cost, roughly?"],
  ["lost", "negative", true, "Appreciate it, but we're happy with our current setup for now."],
  ["lost", "negative", true, "Please remove me from your list, thanks."],
];

const NOTES = [
  "<p><strong>Call notes:</strong> wants online ordering + Google profile cleanup. Budget around $3k.</p>",
  "<p>Sent proposal v2 with the care plan. Decision expected end of week.</p>",
  "<p>Owner prefers WhatsApp. Very happy with the mockups.</p>",
  "<p>Not a fit right now: just renewed with their current agency. Check back in 6 months.</p>",
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24);

// Sample findings for demo audits (the .example sites can't be fetched).
const DEMO_ISSUES: AuditIssue[] = [
  { id: "mobile", severity: "high", title: "Not set up for phones", detail: "The page has no mobile viewport, so on phones it shows tiny, zoomed-out text. Most local searches happen on phones." },
  { id: "https", severity: "high", title: "Not secure (no HTTPS)", detail: 'Browsers mark the site "Not secure", which scares visitors away and hurts Google ranking.' },
  { id: "speed", severity: "medium", title: "Slow to load (4.8s)", detail: "Over half of mobile visitors leave a page that takes more than 3 seconds to load." },
  { id: "stale", severity: "medium", title: "Footer still says © 2019", detail: "An old copyright year makes the site look abandoned, so visitors wonder if you're still open." },
  { id: "contact", severity: "medium", title: "No quick way to contact or book", detail: "There's no tap-to-call link, email link, contact form or booking button on the homepage." },
  { id: "description", severity: "medium", title: "No search description", detail: "Without a meta description, Google shows random text from the page under your link." },
  { id: "og", severity: "low", title: "No social sharing preview", detail: "Links shared on Facebook, WhatsApp or LinkedIn show up without an image or a proper title." },
  { id: "schema", severity: "low", title: "No business info for Google", detail: "Structured data (opening hours, address, reviews) helps you stand out in local search results." },
];
const PASS_LABEL: Record<string, string> = {
  mobile: "Mobile-friendly viewport",
  https: "Secure connection (HTTPS)",
  speed: "Fast first response",
  stale: "Footer looks up to date",
  contact: "Easy to contact or book",
  description: "Meta description present",
  og: "Social sharing preview",
  schema: "Business info for Google (schema)",
};
const DEMO_PASSED = ["Main heading (H1) present", "Good page title", "Images have descriptions"];

function demoAudit(website: string, random: () => number, at: Date): WebsiteAudit {
  const issues = DEMO_ISSUES.filter(() => random() < 0.5);
  const penalty = { high: 20, medium: 10, low: 5 };
  return {
    url: website,
    reachable: true,
    score: Math.max(0, 100 - issues.reduce((sum, i) => sum + penalty[i.severity], 0)),
    loadMs: 900 + Math.floor(random() * 4000),
    issues,
    passed: [...DEMO_PASSED, ...DEMO_ISSUES.filter((i) => !issues.includes(i)).map((i) => PASS_LABEL[i.id])],
    checkedAt: at,
  };
}

function emailBody(seed: Seed) {
  return `Hi ${seed.name.split(" ")[0]},

I was looking at ${seed.company} online and really liked what you've built. The reviews are lovely. I noticed your website is hard to use on a phone and doesn't show up when I search for "${seed.industry.toLowerCase()} near me" in ${seed.location.split(",")[0]}.

We help local businesses like yours get a fast, mobile-friendly site that brings in bookings and customers, usually live within two weeks.

Would a short, free audit of your current site be useful?

Alex
Pixel & Pine Studio`;
}

export async function findDemoProject() {
  await connectToDatabase();
  return Project.collection.findOne({ isDemo: true });
}

export async function deleteDemoData() {
  await connectToDatabase();
  const demos = await Project.collection.find({ isDemo: true }).project({ _id: 1 }).toArray();
  if (!demos.length) return;
  const projectIds = demos.map((d) => d._id);
  const leadIds = (await Lead.find({ projectId: { $in: projectIds } }).select("_id").lean()).map((l) => l._id);
  await Promise.all([
    Note.deleteMany({ leadId: { $in: leadIds } }),
    Lead.deleteMany({ projectId: { $in: projectIds } }),
    Source.deleteMany({ projectId: { $in: projectIds } }),
    Followup.deleteMany({ projectId: { $in: projectIds } }),
    ColdEmail.deleteMany({ projectId: { $in: projectIds } }),
    AiOutreachSettings.deleteMany({ projectId: { $in: projectIds } }),
  ]);
  await Project.collection.deleteMany({ _id: { $in: projectIds } });
}

/** Replaces any old demo project with a freshly seeded one (dates are relative to now). Returns its id. */
export async function seedDemoProject(userId: string): Promise<string> {
  await deleteDemoData();
  const createdBy = new Types.ObjectId(userId);
  const now = Date.now();
  const random = rng(42);

  const { insertedId: projectId } = await Project.collection.insertOne({
    ...DEMO_PROJECT,
    createdBy,
    createdAt: new Date(), // never the oldest project, so it is never picked as the default
    updatedAt: new Date(),
  });

  const sources = await Source.insertMany([
    { projectId, name: "AI Lead Finder", type: "api", description: "Leads discovered via Claude with web search", uploadedBy: createdBy },
    { projectId, name: "Chamber of Commerce list.csv", type: "csv", fileType: "csv", description: "Member directory export", uploadedBy: createdBy },
    { projectId, name: "Referrals", type: "manual", description: "Introduced by happy clients", uploadedBy: createdBy },
  ]);
  const [aiSource, csvSource, referralSource] = sources;

  await AiOutreachSettings.create({ projectId });

  const leadDocs = LEADS.map((seed, i) => {
    const outcome = i < OUTCOMES.length * 3 && i % 3 === 0 ? OUTCOMES[(i / 3) % OUTCOMES.length] : null;
    // Leads that replied are recent, so the "Today" card has replies to answer.
    const daysAgo = outcome ? 2 + Math.floor(random() * 12) : Math.floor(random() * 29);
    const createdAt = new Date(now - daysAgo * DAY - Math.floor(random() * 8) * 60 * 60 * 1000);
    const emailed = outcome !== null || random() < 0.55;
    const score = Math.min(10, Math.round(outcome ? 6 + random() * 4 : 2 + random() * 8));
    const sourceId = seed.q >= 0 ? aiSource._id : i % 2 ? csvSource._id : referralSource._id;
    const contactedAt = new Date(createdAt.getTime() + (1 + Math.floor(random() * 2)) * 60 * 60 * 1000);
    const repliedAt =
      outcome?.[2] && contactedAt.getTime() + DAY < now
        ? new Date(Math.min(now - 60 * 60 * 1000, contactedAt.getTime() + (1 + Math.floor(random() * 3)) * DAY))
        : undefined;

    return {
      seed,
      emailed,
      contactedAt,
      repliedAt,
      doc: {
        projectId,
        sourceId,
        name: seed.name,
        email: `${seed.name.split(" ")[0].toLowerCase()}@${slug(seed.company)}.example`,
        phone: `+1 555 0${String(100 + i).slice(-3)}`,
        company: seed.company,
        industry: seed.industry,
        website: `https://${slug(seed.company)}.example`,
        location: seed.location,
        tags: [seed.industry.toLowerCase()],
        customFields: seed.q >= 0 ? { query: QUERIES[seed.q] } : {},
        status: outcome ? outcome[0] : emailed ? "contacted" : "new",
        sentiment: outcome ? (repliedAt ? outcome[1] : "unknown") : "unknown",
        score,
        scoreReason:
          score >= 8
            ? `${seed.industry} with strong reviews but an outdated, slow website: a clear need for a refresh.`
            : score >= 5
              ? `Reasonable fit: has a basic site, but local SEO and mobile experience could improve.`
              : `Weak fit: recently updated website and an in-house marketing person.`,
        lastContactedAt: emailed ? contactedAt : undefined,
        repliedAt,
        replySnippet: repliedAt ? outcome?.[3] : undefined,
        audit: demoAudit(`https://${slug(seed.company)}.example/`, random, createdAt),
        createdAt,
        updatedAt: repliedAt || createdAt,
      },
    };
  });

  // Raw inserts keep the back-dated createdAt/sentAt values (mongoose timestamps would overwrite them).
  // Undefined fields are dropped: the raw driver would store them as null, and the app checks fields with $exists.
  const leads = leadDocs.map((l) => ({ _id: new Types.ObjectId(), ...l.doc }));
  const clean = (doc: Record<string, unknown>) => Object.fromEntries(Object.entries(doc).filter(([, v]) => v !== undefined));
  await Lead.collection.insertMany(leads.map(clean));

  const emails: Array<Record<string, unknown>> = [];
  const followups: Array<Record<string, unknown>> = [];
  const notes: Array<Record<string, unknown>> = [];

  leads.forEach((lead, i) => {
    const info = leadDocs[i];
    const subject = `A quick idea for ${info.seed.company}`;
    const firstBody = [emailBody(info.seed), auditEmailSnippet(String(lead._id), lead.audit)].filter(Boolean).join("\n\n");
    if (info.emailed) {
      emails.push({
        projectId,
        leadId: lead._id,
        to: lead.email,
        subject,
        body: firstBody,
        status: "sent",
        step: 0,
        sentAt: info.contactedAt,
        messageId: `<demo-${String(lead._id)}@pixelandpine.example>`,
        createdAt: info.contactedAt,
        updatedAt: info.contactedAt,
      });
      if (!info.repliedAt && info.contactedAt.getTime() + 3 * DAY < now) {
        const at = new Date(info.contactedAt.getTime() + 3 * DAY);
        emails.push({
          projectId,
          leadId: lead._id,
          to: lead.email,
          subject: `Re: ${subject}`,
          body: `Hi ${info.seed.name.split(" ")[0]}, just floating this back up in case it got buried. Happy to send the free audit over, no strings attached.\n\nAlex`,
          status: "sent",
          step: 1,
          sentAt: at,
          createdAt: at,
          updatedAt: at,
        });
      } else if (!info.repliedAt) {
        emails.push({
          projectId,
          leadId: lead._id,
          to: lead.email,
          subject: `Re: ${subject}`,
          body: "",
          status: "queued",
          step: 1,
          scheduledFor: new Date(info.contactedAt.getTime() + 3 * DAY),
          createdAt: info.contactedAt,
          updatedAt: info.contactedAt,
        });
      }
    } else if (i % 4 === 1) {
      emails.push({
        projectId,
        leadId: lead._id,
        to: lead.email,
        subject,
        body: firstBody,
        status: "pending",
        step: 0,
        createdAt: lead.createdAt,
        updatedAt: lead.createdAt,
      });
    }

    if (info.repliedAt && ["qualified", "proposal", "negotiation", "contacted"].includes(String(lead.status))) {
      const offsets = [-1, 0, 1, 3];
      followups.push({
        projectId,
        leadId: lead._id,
        date: new Date(now + offsets[i % offsets.length] * DAY + 2 * 60 * 60 * 1000),
        type: ["call", "meeting", "email", "whatsapp"][i % 4],
        status: "pending",
        notes: ["Discuss scope and budget", "Walk through homepage mockup", "Send revised proposal", "Check in after their busy weekend"][i % 4],
        createdBy,
      });
    }
    if (lead.status === "won" || lead.status === "lost") {
      followups.push({
        projectId,
        leadId: lead._id,
        date: new Date(now - 5 * DAY),
        type: "call",
        status: "completed",
        notes: lead.status === "won" ? "Signed! Kick-off booked." : "Not moving forward this year.",
        createdBy,
      });
    }
    if (info.repliedAt) {
      notes.push({ leadId: lead._id, content: NOTES[i % NOTES.length], createdBy });
    }
  });

  const stamp = (docs: Array<Record<string, unknown>>) =>
    docs.map((d) => clean({ createdAt: new Date(), updatedAt: new Date(), ...d }));
  await Promise.all([
    ColdEmail.collection.insertMany(stamp(emails)),
    followups.length ? Followup.collection.insertMany(stamp(followups)) : null,
    notes.length ? Note.collection.insertMany(stamp(notes)) : null,
  ]);
  return String(projectId);
}
