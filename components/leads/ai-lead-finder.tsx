"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type FoundLead = {
  _id: string;
  name: string;
  company?: string;
  industry?: string;
  website?: string;
  email?: string;
  phone?: string;
  location?: string;
};

type AiLeadFinderProps = {
  canUse: boolean;
};

export function AiLeadFinder({ canUse }: AiLeadFinderProps) {
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<FoundLead[] | null>(null);
  const [emailed, setEmailed] = useState<boolean | null>(null);
  const [coldEmailsSent, setColdEmailsSent] = useState(0);
  const [coldEmailsDrafted, setColdEmailsDrafted] = useState(0);

  async function handleFindLeads(e: React.FormEvent) {
    e.preventDefault();
    if (!canUse || loading) {
      return;
    }

    setLoading(true);
    setError("");
    setResults(null);
    setEmailed(null);

    try {
      const res = await fetch("/api/leads/ai-find", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, count }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || "AI lead search failed");
      }

      setResults(payload.data as FoundLead[]);
      setEmailed(Boolean(payload.emailed));
      setColdEmailsSent(Number(payload.coldEmailsSent) || 0);
      setColdEmailsDrafted(Number(payload.coldEmailsDrafted) || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI lead search failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI Lead Finder</CardTitle>
        <CardDescription>
          Describe who you&apos;re looking for and Claude will search the web for real leads, save them, and email you a summary.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!canUse ? (
          <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
            Only admins and managers can run AI lead search.
          </p>
        ) : (
          <form className="space-y-3" onSubmit={handleFindLeads}>
            <Textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Small agencies in Austin, TX that need app development or digital marketing help"
              required
              minLength={10}
              rows={3}
            />
            <div className="flex items-center gap-3">
              <label className="text-sm text-muted-foreground" htmlFor="ai-lead-count">
                How many leads
              </label>
              <Input
                id="ai-lead-count"
                type="number"
                min={1}
                max={20}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-20"
              />
              <Button type="submit" disabled={loading}>
                {loading ? "Searching..." : "Find Leads with AI"}
              </Button>
            </div>
          </form>
        )}

        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        {results ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Found {results.length} lead{results.length === 1 ? "" : "s"}.{" "}
              {coldEmailsSent > 0
                ? `Sent ${coldEmailsSent} cold email${coldEmailsSent === 1 ? "" : "s"}. `
                : `Saved ${coldEmailsDrafted} cold email draft${coldEmailsDrafted === 1 ? "" : "s"} for review on the Cold Emails page. `}
              {emailed ? "Emailed you a summary." : "Could not send the email summary."}
            </p>
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Website</TableHead>
                    <TableHead>Location</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((lead) => (
                    <TableRow key={lead._id}>
                      <TableCell>{lead.name}</TableCell>
                      <TableCell className="text-muted-foreground">{lead.company || "-"}</TableCell>
                      <TableCell className="text-muted-foreground">{lead.website || "-"}</TableCell>
                      <TableCell className="text-muted-foreground">{lead.location || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
