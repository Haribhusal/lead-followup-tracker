// Pure rules for the cold email follow-up sequence. No database or framework
// imports here, so this file can be unit tested with plain `node --test`.

export type FollowUpSettings = {
  followUpEnabled: boolean;
  followUpDelayDays: number;
  followUpMaxSteps: number;
  autoSendFollowUps: boolean;
};

export const DEFAULT_FOLLOW_UP_SETTINGS: FollowUpSettings = {
  followUpEnabled: true,
  followUpDelayDays: 3,
  followUpMaxSteps: 2,
  autoSendFollowUps: false,
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function resolveFollowUpSettings(raw?: Partial<FollowUpSettings> | null): FollowUpSettings {
  const clamp = (value: unknown, min: number, max: number, fallback: number) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
  };
  return {
    followUpEnabled: raw?.followUpEnabled ?? DEFAULT_FOLLOW_UP_SETTINGS.followUpEnabled,
    followUpDelayDays: clamp(raw?.followUpDelayDays, 1, 30, DEFAULT_FOLLOW_UP_SETTINGS.followUpDelayDays),
    followUpMaxSteps: clamp(raw?.followUpMaxSteps, 1, 5, DEFAULT_FOLLOW_UP_SETTINGS.followUpMaxSteps),
    autoSendFollowUps: raw?.autoSendFollowUps ?? DEFAULT_FOLLOW_UP_SETTINGS.autoSendFollowUps,
  };
}

/**
 * Lead statuses that keep a sequence running. Once someone moves the lead on
 * (qualified, won, lost...), usually because they replied, follow-ups stop.
 */
export const FOLLOW_UP_ACTIVE_LEAD_STATUSES = ["new", "contacted"];

export type FollowUpCandidate = {
  status: string;
  step?: number | null;
  sentAt?: Date | string | null;
  hasNextEmail: boolean;
  leadStatus?: string | null;
};

/** Whether a sent email should get the next follow-up drafted now. */
export function isFollowUpDue(email: FollowUpCandidate, settings: FollowUpSettings, now: Date): boolean {
  if (!settings.followUpEnabled) return false;
  if (email.status !== "sent" || !email.sentAt) return false;
  if (email.hasNextEmail) return false;
  if ((email.step ?? 0) >= settings.followUpMaxSteps) return false;
  if (!email.leadStatus || !FOLLOW_UP_ACTIVE_LEAD_STATUSES.includes(email.leadStatus)) return false;
  const sentAt = new Date(email.sentAt).getTime();
  return now.getTime() - sentAt >= settings.followUpDelayDays * DAY_MS;
}

/** Latest date an email can have been sent and still be due, for the DB query. */
export function followUpCutoff(settings: FollowUpSettings, now: Date): Date {
  return new Date(now.getTime() - settings.followUpDelayDays * DAY_MS);
}

export function followUpSubject(previousSubject: string): string {
  const base = previousSubject.replace(/^\s*((re|fwd?)\s*:\s*)+/i, "").trim();
  return `Re: ${base}`;
}

function firstName(name?: string | null): string {
  const first = (name || "").trim().split(/\s+/)[0];
  return first || "there";
}

/**
 * Plain-text follow-up body. Short and low-pressure; the last step is a polite
 * "closing the loop" note so the sequence ends cleanly.
 */
export function buildFollowUpBody(input: {
  step: number;
  maxSteps: number;
  leadName?: string | null;
  company?: string | null;
  signer: string;
  previousBody: string;
  previousSentAt?: Date | string | null;
}): string {
  const hi = `Hi ${firstName(input.leadName)},`;
  const about = input.company ? ` for ${input.company}` : "";
  const isLast = input.step >= input.maxSteps;

  const middle = isLast
    ? `I haven't heard back, so I'll assume the timing isn't right and won't keep filling your inbox. If it ever becomes useful${about}, just reply here and I'll pick it up.`
    : `Just following up on my note below in case it got buried. Would a quick 15-minute chat be useful to see if this could help${about}? Happy to work around your schedule.`;

  const sentOn = input.previousSentAt ? new Date(input.previousSentAt).toDateString() : "earlier";
  const quoted = input.previousBody
    .trim()
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

  return `${hi}\n\n${middle}\n\nThanks,\n${input.signer}\n\nOn ${sentOn}, ${input.signer} wrote:\n${quoted}`;
}
