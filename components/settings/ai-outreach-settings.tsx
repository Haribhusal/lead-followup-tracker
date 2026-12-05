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
  const [autoSendColdEmails, setAutoSendColdEmails] = useState(true);
  const [followUpEnabled, setFollowUpEnabled] = useState(true);
  const [followUpDelayDays, setFollowUpDelayDays] = useState(3);
  const [followUpMaxSteps, setFollowUpMaxSteps] = useState(2);
  const [autoSendFollowUps, setAutoSendFollowUps] = useState(false);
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
          setAutoSendColdEmails(payload.data.autoSendColdEmails ?? true);
          setFollowUpEnabled(payload.data.followUpEnabled ?? true);
          setFollowUpDelayDays(payload.data.followUpDelayDays || 3);
          setFollowUpMaxSteps(payload.data.followUpMaxSteps || 2);
          setAutoSendFollowUps(payload.data.autoSendFollowUps ?? false);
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
          followUpEnabled,
          followUpDelayDays,
          followUpMaxSteps,
          autoSendFollowUps,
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
          personalized cold emails. With auto-send on, those emails go out immediately — no review step.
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

        <div className="space-y-3 rounded-lg border p-3">
          <p className="text-sm font-medium">Follow-up sequence</p>
          <p className="text-xs text-muted-foreground">
            If a lead is still &quot;new&quot; or &quot;contacted&quot; after the wait below, a short follow-up is drafted in the same email
            thread. Move the lead to another status (for example when they reply) or discard a follow-up draft to stop the
            sequence for that lead.
          </p>
          <div className="flex items-center gap-2">
            <Switch id="ai-outreach-followups" checked={followUpEnabled} onCheckedChange={setFollowUpEnabled} />
            <Label htmlFor="ai-outreach-followups">Draft follow-ups automatically</Label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Label htmlFor="ai-outreach-followup-delay" className="text-muted-foreground">
              Wait (days)
            </Label>
            <Input
              id="ai-outreach-followup-delay"
              type="number"
              min={1}
              max={30}
              value={followUpDelayDays}
              onChange={(e) => setFollowUpDelayDays(Number(e.target.value))}
              className="w-20"
            />
            <Label htmlFor="ai-outreach-followup-steps" className="text-muted-foreground">
              Follow-ups per lead
            </Label>
            <Input
              id="ai-outreach-followup-steps"
              type="number"
              min={1}
              max={5}
              value={followUpMaxSteps}
              onChange={(e) => setFollowUpMaxSteps(Number(e.target.value))}
              className="w-20"
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch id="ai-outreach-followup-autosend" checked={autoSendFollowUps} onCheckedChange={setAutoSendFollowUps} />
            <Label htmlFor="ai-outreach-followup-autosend">Auto-send follow-ups (off = save as pending drafts for review)</Label>
          </div>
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
