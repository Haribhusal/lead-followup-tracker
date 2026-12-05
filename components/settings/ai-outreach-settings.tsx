"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export function AiOutreachSettingsCard() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(5);
  const [autoSendColdEmails, setAutoSendColdEmails] = useState(false);
  const [dailySendLimit, setDailySendLimit] = useState(30);
  const [minutesBetweenSends, setMinutesBetweenSends] = useState(3);
  const [followupsEnabled, setFollowupsEnabled] = useState(true);
  const [followupDelayDays, setFollowupDelayDays] = useState(3);
  const [maxFollowups, setMaxFollowups] = useState(2);
  const [lastRunAt, setLastRunAt] = useState<string | undefined>();
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/settings/ai-outreach")
      .then((res) => res.json())
      .then((payload) => {
        if (payload?.success) {
          setEnabled(Boolean(payload.data.enabled));
          setQuery(payload.data.query || "");
          setCount(payload.data.count || 5);
          setAutoSendColdEmails(payload.data.autoSendColdEmails ?? false);
          setDailySendLimit(payload.data.dailySendLimit ?? 30);
          setMinutesBetweenSends(payload.data.minutesBetweenSends ?? 3);
          setFollowupsEnabled(payload.data.followupsEnabled ?? true);
          setFollowupDelayDays(payload.data.followupDelayDays ?? 3);
          setMaxFollowups(payload.data.maxFollowups ?? 2);
          setLastRunAt(payload.data.lastRunAt);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/settings/ai-outreach", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          query,
          count,
          autoSendColdEmails,
          dailySendLimit,
          minutesBetweenSends,
          followupsEnabled,
          followupDelayDays,
          maxFollowups,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || "Could not save settings");
      }
      setMessage("Saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save settings");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>AI Outreach (daily)</CardTitle>
          <CardDescription>Loading...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI Outreach (daily)</CardTitle>
        <CardDescription>
          When enabled, the app searches for new leads once a day using the query below, saves them, and drafts
          personalized cold emails. With auto-send on, they are queued and sent automatically within your daily limit,
          spaced apart; with it off they wait in Cold Emails for your review.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Switch id="ai-outreach-enabled" checked={enabled} onCheckedChange={setEnabled} />
          <Label htmlFor="ai-outreach-enabled">Enable daily AI lead search</Label>
        </div>

        <div className="flex items-center gap-2">
          <Switch id="ai-outreach-autosend" checked={autoSendColdEmails} onCheckedChange={setAutoSendColdEmails} />
          <Label htmlFor="ai-outreach-autosend">Auto-send cold emails (off = save as pending drafts for review instead)</Label>
        </div>

        <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
          <NumberField id="daily-limit" label="Max emails per day" value={dailySendLimit} min={1} max={500} onChange={setDailySendLimit} />
          <NumberField
            id="spacing"
            label="Minutes between emails"
            value={minutesBetweenSends}
            min={0}
            max={120}
            onChange={setMinutesBetweenSends}
          />
          <div className="flex items-center gap-2 sm:col-span-2">
            <Switch id="followups-enabled" checked={followupsEnabled} onCheckedChange={setFollowupsEnabled} />
            <Label htmlFor="followups-enabled">Send AI follow-ups when there&apos;s no reply (stops as soon as they reply)</Label>
          </div>
          <NumberField
            id="followup-delay"
            label="Days before each follow-up"
            value={followupDelayDays}
            min={1}
            max={30}
            onChange={setFollowupDelayDays}
          />
          <NumberField id="max-followups" label="Follow-ups per lead" value={maxFollowups} min={0} max={5} onChange={setMaxFollowups} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ai-outreach-query">Default search criteria</Label>
          <Textarea
            id="ai-outreach-query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Small businesses or agencies needing web/app development, digital marketing, or graphic design help"
            rows={3}
          />
        </div>

        <div className="flex items-center gap-3">
          <Label htmlFor="ai-outreach-count" className="text-muted-foreground">
            Leads per run
          </Label>
          <Input
            id="ai-outreach-count"
            type="number"
            min={1}
            max={20}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-20"
          />
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>

        {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
        {lastRunAt ? <p className="text-xs text-muted-foreground">Last run: {new Date(lastRunAt).toLocaleString()}</p> : null}
      </CardContent>
    </Card>
  );
}

function NumberField({
  id,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={id} className="text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
        className="w-20"
      />
    </div>
  );
}
