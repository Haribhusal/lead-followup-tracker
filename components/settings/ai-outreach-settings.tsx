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
        body: JSON.stringify({ enabled, query, count, autoSendColdEmails }),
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
          personalized cold emails as drafts for you to review on the Cold Emails page. Only turn on auto-send if you
          want them to go out immediately with no review. Every cold email includes an unsubscribe link, and
          addresses on the suppression list are never emailed.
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
