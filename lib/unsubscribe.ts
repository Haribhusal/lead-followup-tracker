import { createHmac, timingSafeEqual } from "crypto";

import { ColdEmail } from "@/models/ColdEmail";
import { Suppression } from "@/models/Suppression";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function getSecret() {
  const secret = process.env.UNSUBSCRIBE_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("Missing UNSUBSCRIBE_SECRET or NEXTAUTH_SECRET; cannot build unsubscribe links");
  }
  return secret;
}

function getBaseUrl() {
  const base = process.env.APP_URL || process.env.NEXTAUTH_URL;
  if (!base) {
    throw new Error("Missing APP_URL or NEXTAUTH_URL; cannot build unsubscribe links");
  }
  return base.replace(/\/+$/, "");
}

export function signUnsubscribeToken(email: string) {
  return createHmac("sha256", getSecret()).update(`unsubscribe:${normalizeEmail(email)}`).digest("base64url");
}

export function verifyUnsubscribeToken(email: string, token: string) {
  if (!email || !token) return false;
  const expected = Buffer.from(signUnsubscribeToken(email));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function buildUnsubscribeUrls(email: string) {
  const params = new URLSearchParams({ e: normalizeEmail(email), t: signUnsubscribeToken(email) });
  const base = getBaseUrl();
  return {
    // Human-facing page with a confirm button (link scanners can't unsubscribe people by prefetching it).
    pageUrl: `${base}/unsubscribe?${params}`,
    // RFC 8058 one-click endpoint for the List-Unsubscribe header (Gmail/Yahoo "Unsubscribe" button).
    oneClickUrl: `${base}/api/unsubscribe?${params}`,
  };
}

export async function isSuppressed(email: string) {
  const found = await Suppression.exists({ email: normalizeEmail(email) });
  return Boolean(found);
}

export async function filterSuppressed(emails: string[]) {
  const normalized = emails.map(normalizeEmail).filter(Boolean);
  if (normalized.length === 0) return new Set<string>();
  const rows = await Suppression.find({ email: { $in: normalized } }, { email: 1 }).lean();
  return new Set(rows.map((row) => String((row as { email: string }).email)));
}

export async function suppressEmail(email: string, reason: "unsubscribed" | "manual", projectId?: string) {
  const normalized = normalizeEmail(email);
  await Suppression.updateOne(
    { email: normalized },
    { $setOnInsert: { email: normalized, reason, ...(projectId ? { projectId } : {}) } },
    { upsert: true },
  );
  // Pull any queued drafts to this address so nobody can send them by accident.
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await ColdEmail.updateMany(
    { to: { $regex: `^\\s*${escaped}\\s*$`, $options: "i" }, status: "pending" },
    { $set: { status: "suppressed" } },
  );
}
