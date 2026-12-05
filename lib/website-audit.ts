import { createHmac, timingSafeEqual } from "crypto";

import { appBaseUrl } from "@/lib/outreach";
import { normalizeWebsiteUrl, safeFetch } from "@/lib/safe-fetch";

/**
 * Prospect website audit: fast, rule-based checks on the lead's homepage (no AI tokens). The findings feed the
 * first email ("I noticed 3 things on your site…") and a shareable public report at /audit/[leadId].
 */

export type Severity = "high" | "medium" | "low";

export type AuditIssue = { id: string; severity: Severity; title: string; detail: string };

export type WebsiteAudit = {
  url: string;
  reachable: boolean;
  score: number; // 0-100, higher is better
  loadMs: number;
  issues: AuditIssue[];
  passed: string[];
  checkedAt: Date;
};

const PENALTY: Record<Severity, number> = { high: 20, medium: 10, low: 5 };
const ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

const count = (html: string, re: RegExp) => (html.match(re) || []).length;
const has = (html: string, re: RegExp) => re.test(html);

export async function auditWebsite(rawUrl: string): Promise<WebsiteAudit> {
  const target = normalizeWebsiteUrl(rawUrl);
  const issues: AuditIssue[] = [];
  const passed: string[] = [];
  const add = (ok: boolean, pass: string, issue: AuditIssue) => (ok ? passed.push(pass) : issues.push(issue));

  const started = Date.now();
  let page: Awaited<ReturnType<typeof safeFetch>> | null = null;
  try {
    page = await safeFetch(target, { accept: "text/html", maxBytes: 1_500_000, timeoutMs: 12_000 });
  } catch {
    page = null;
  }
  const loadMs = Date.now() - started;

  if (!page || !page.ok) {
    const issue: AuditIssue = {
      id: "down",
      severity: "high",
      title: "Website didn't load",
      detail: page
        ? `The homepage returned an error (status ${page.status}). Visitors and Google see a broken site.`
        : "The homepage didn't respond. Customers searching for you may think the business has closed.",
    };
    return { url: target, reachable: false, score: 20, loadMs, issues: [issue], passed: [], checkedAt: new Date() };
  }

  const html = page.text;
  const lower = html.toLowerCase();
  const year = new Date().getFullYear();

  add(page.url.startsWith("https://"), "Secure connection (HTTPS)", {
    id: "https",
    severity: "high",
    title: "Not secure (no HTTPS)",
    detail: 'Browsers mark the site "Not secure", which scares visitors away and hurts Google ranking.',
  });

  add(loadMs < 3000, `Fast first response (${(loadMs / 1000).toFixed(1)}s)`, {
    id: "speed",
    severity: loadMs > 6000 ? "high" : "medium",
    title: `Slow to load (${(loadMs / 1000).toFixed(1)}s)`,
    detail: "Over half of mobile visitors leave a page that takes more than 3 seconds to load.",
  });

  add(has(lower, /<meta[^>]+name=["']viewport["']/), "Mobile-friendly viewport", {
    id: "mobile",
    severity: "high",
    title: "Not set up for phones",
    detail: "The page has no mobile viewport, so on phones it shows tiny, zoomed-out text. Most local searches happen on phones.",
  });

  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim();
  add(title.length >= 10 && title.length <= 70, "Good page title", {
    id: "title",
    severity: "medium",
    title: title ? "Weak page title" : "No page title",
    detail: "The title is the blue headline in Google results. A clear title with your service and city gets more clicks.",
  });

  add(has(lower, /<meta[^>]+name=["']description["'][^>]+content=["'][^"']{30,}/), "Meta description present", {
    id: "description",
    severity: "medium",
    title: "No search description",
    detail: "Without a meta description, Google shows random text from the page under your link.",
  });

  add(count(lower, /<h1[\s>]/g) >= 1, "Main heading (H1) present", {
    id: "h1",
    severity: "low",
    title: "No main heading",
    detail: "Pages without a clear main heading are harder for visitors and Google to understand.",
  });

  const imgs = count(lower, /<img[\s>]/g);
  const noAlt = imgs - count(lower, /<img[^>]+alt=["'][^"']+["']/g);
  add(noAlt <= 2, "Images have descriptions", {
    id: "alt",
    severity: "low",
    title: `${noAlt} images without descriptions`,
    detail: "Image descriptions (alt text) help Google Images and visitors using screen readers.",
  });

  const years = [...html.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map((m) => Number(m[1]));
  const latest = years.length ? Math.max(...years) : year;
  add(latest >= year - 1, "Footer looks up to date", {
    id: "stale",
    severity: "medium",
    title: `Footer still says © ${latest}`,
    detail: "An old copyright year makes the site look abandoned, so visitors wonder if you're still open.",
  });

  add(has(lower, /href=["'](tel:|mailto:)|<form[\s>]|calendly|booking|book now|book-online|reserve/), "Easy to contact or book", {
    id: "contact",
    severity: "medium",
    title: "No quick way to contact or book",
    detail: "There's no tap-to-call link, email link, contact form or booking button on the homepage.",
  });

  add(has(lower, /property=["']og:(title|image)["']/), "Social sharing preview", {
    id: "og",
    severity: "low",
    title: "No social sharing preview",
    detail: "Links shared on Facebook, WhatsApp or LinkedIn show up without an image or a proper title.",
  });

  add(has(lower, /application\/ld\+json/), "Business info for Google (schema)", {
    id: "schema",
    severity: "low",
    title: "No business info for Google",
    detail: "Structured data (opening hours, address, reviews) helps you stand out in local search results.",
  });

  issues.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  const score = Math.max(0, 100 - issues.reduce((sum, i) => sum + PENALTY[i.severity], 0));
  return { url: page.url, reachable: true, score, loadMs, issues, passed, checkedAt: new Date() };
}

function auditSecret() {
  const value = process.env.UNSUBSCRIBE_SECRET || process.env.NEXTAUTH_SECRET;
  if (!value) throw new Error("Missing NEXTAUTH_SECRET (used to sign audit report links)");
  return value;
}

export function auditToken(leadId: string) {
  return createHmac("sha256", auditSecret()).update(`audit:${leadId}`).digest("base64url").slice(0, 22);
}

export function verifyAuditToken(leadId: string, token: string) {
  const expected = Buffer.from(auditToken(leadId));
  const given = Buffer.from(token || "");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Public, unguessable link to the report, safe to put in an email. */
export function auditReportUrl(leadId: string) {
  return `${appBaseUrl()}/audit/${leadId}?t=${auditToken(leadId)}`;
}

/** A short P.S. for the first email: the top findings plus the report link. Empty when there is nothing to say. */
export function auditEmailSnippet(leadId: string, audit: WebsiteAudit) {
  const top = audit.issues.slice(0, 3);
  if (!top.length) return "";
  const domain = audit.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");
  return [
    `P.S. I ran a quick free check of ${domain} and noticed a few things that are easy to fix:`,
    ...top.map((issue) => `- ${issue.title}`),
    `Here's the short report: ${auditReportUrl(leadId)}`,
  ].join("\n");
}

/** Audits a lead's website and stores the result on the lead. Returns null when the lead has no website. */
export async function auditLead(leadId: string, website: string | undefined) {
  if (!website?.trim()) return null;
  const { Lead } = await import("@/models/Lead");
  const audit = await auditWebsite(website);
  await Lead.updateOne({ _id: leadId }, { $set: { audit } });
  return audit;
}
