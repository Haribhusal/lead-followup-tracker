"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Settings card for the reply assistant's inputs (stored on the current project). */
export function ReplySettingsCard({
  projectId,
  projectName,
  bookingLink: initialLink,
  pricing: initialPricing,
}: {
  projectId: string;
  projectName: string;
  bookingLink: string;
  pricing: string;
}) {
  const [bookingLink, setBookingLink] = useState(initialLink);
  const [pricing, setPricing] = useState(initialPricing);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    setBusy(true);
    setMessage("");
    const res = await fetch(`/api/projects/${projectId}/reply-settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingLink, pricing }),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    setMessage(res.ok ? "Saved." : payload?.message || "Could not save");
  }

  const missing = !initialLink.trim() || !initialPricing.trim();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reply assistant</CardTitle>
        <CardDescription>
          What the AI uses when it drafts answers to leads who reply, for {projectName}. Without prices it offers a quote after a
          call instead of quoting numbers.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {missing ? (
          <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning-foreground">
            Add your booking link and rates so AI replies can book calls and answer price questions.
          </p>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="reply-booking">Booking link</Label>
          <Input
            id="reply-booking"
            value={bookingLink}
            onChange={(e) => setBookingLink(e.target.value)}
            placeholder="https://calendly.com/you/intro-call"
          />
          <p className="text-xs text-muted-foreground">Calendly, Cal.com, Google Calendar booking page, or similar.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reply-pricing">Pricing / rates</Label>
          <Textarea
            id="reply-pricing"
            value={pricing}
            onChange={(e) => setPricing(e.target.value)}
            rows={4}
            placeholder={"Business website from $1,500\nWebsite redesign from $1,000\nSEO from $300/month\nMaintenance $49/month"}
          />
          <p className="text-xs text-muted-foreground">Ranges are fine. The AI only quotes what you write here.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
          {message ? <span className="text-sm text-muted-foreground">{message}</span> : null}
        </div>
      </CardContent>
    </Card>
  );
}
