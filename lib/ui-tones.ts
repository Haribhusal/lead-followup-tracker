// One color language for statuses across the app: soft tinted badges built from theme tokens.
// Use with <Badge variant="outline" className={tone(...)}>.

const TONES = {
  neutral: "border-border bg-muted text-muted-foreground",
  primary: "border-primary/20 bg-primary/10 text-primary",
  info: "border-info/25 bg-info/10 text-info",
  success: "border-success/25 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/15 text-warning-foreground",
  danger: "border-destructive/25 bg-destructive/10 text-destructive",
} as const;

export type Tone = keyof typeof TONES;

const LEAD_STATUS_TONE: Record<string, Tone> = {
  new: "neutral",
  contacted: "info",
  qualified: "primary",
  proposal: "primary",
  negotiation: "warning",
  won: "success",
  lost: "danger",
};

const SENTIMENT_TONE: Record<string, Tone> = {
  positive: "success",
  neutral: "neutral",
  negative: "danger",
  unknown: "neutral",
};

const EMAIL_STATUS_TONE: Record<string, Tone> = {
  pending: "warning",
  queued: "info",
  sent: "success",
  failed: "danger",
  skipped: "neutral",
  discarded: "neutral",
};

export function tone(name: Tone) {
  return TONES[name];
}

export const leadStatusTone = (status?: string) => TONES[LEAD_STATUS_TONE[status || ""] || "neutral"];
export const sentimentTone = (sentiment?: string) => TONES[SENTIMENT_TONE[sentiment || ""] || "neutral"];
export const emailStatusTone = (status?: string) => TONES[EMAIL_STATUS_TONE[status || ""] || "neutral"];

export function scoreTone(score?: number) {
  if (!score) return TONES.neutral;
  if (score >= 8) return TONES.success;
  if (score >= 5) return TONES.primary;
  return TONES.warning;
}
