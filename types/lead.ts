export type LeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "proposal"
  | "negotiation"
  | "won"
  | "lost";

export type Sentiment = "positive" | "neutral" | "negative" | "unknown";

export type FollowupType = "call" | "email" | "meeting" | "whatsapp" | "other";

export interface LeadFilters {
  q?: string;
  status?: LeadStatus;
  sentiment?: Sentiment;
  sourceId?: string;
  company?: string;
  location?: string;
  page?: number;
  limit?: number;
}
