"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { leadStatusTone, scoreTone, sentimentTone, tone } from "@/lib/ui-tones";
import { cn } from "@/lib/utils";

type LeadRow = {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  category?: string;
  rating?: string;
  reviewsCount?: string;
  score?: number;
  scoreReason?: string;
  repliedAt?: string;
  replySnippet?: string;
  auditScore?: number;
  auditIssues?: string[];
  auditUrl?: string;
  location?: string;
  website?: string;
  status: string;
  sentiment: string;
  followupId?: string;
  followupStatus?: string;
  followupNotes?: string;
  followupDate?: string;
  sourceName?: string;
  updatedAt?: string;
  customFieldsText?: string;
};

function DetailItem({ label, value }: { label: string; value?: string }) {
  return (
    <div className="rounded-lg border bg-muted/40 p-3">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-sm">{value || "-"}</p>
    </div>
  );
}

const FOLLOWUP_STATUS_OPTIONS = [
  "pending",
  "in-progress",
  "completed",
  "cancelled",
];

const CONTACT_FILTER_LABELS: Record<string, string> = {
  all: "All Contacts",
  has: "Has Contact Number",
  none: "No Contact Number",
};

const WEBSITE_FILTER_LABELS: Record<string, string> = {
  all: "All Website Types",
  real: "Real Website",
  google: "Google Listing",
  none: "No Website",
};

function isGoogleLink(url?: string) {
  if (!url) {
    return false;
  }
  return /(^|\.)google\./i.test(url);
}

function getWebsiteKind(url?: string): "none" | "google" | "real" {
  if (!url) {
    return "none";
  }
  return isGoogleLink(url) ? "google" : "real";
}

function getWebsiteMeta(url?: string) {
  if (!url) {
    return { label: "-", toneClass: "text-muted-foreground", title: "" };
  }

  const google = isGoogleLink(url);
  if (google) {
    return {
      label: "Google Listing",
      toneClass: "text-warning-foreground",
      title: url,
    };
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./i, "");
    return {
      label: host || "Real Website",
      toneClass: "text-info",
      title: url,
    };
  } catch {
    return {
      label: "Real Website",
      toneClass: "text-info",
      title: url,
    };
  }
}

export function LeadTable({ leads }: { leads: LeadRow[] }) {
  const router = useRouter();
  const [auditing, setAuditing] = useState(false);
  const [query, setQuery] = useState("");
  const [contactFilter, setContactFilter] = useState<"all" | "has" | "none">(
    "all",
  );
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sentimentFilter, setSentimentFilter] = useState<string>("all");
  const [sortByFit, setSortByFit] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [websiteFilter, setWebsiteFilter] = useState<
    "all" | "google" | "real" | "none"
  >("all");
  const [followupFilter, setFollowupFilter] = useState<string>("all");
  const [rows, setRows] = useState<LeadRow[]>(leads);
  const [drawerLead, setDrawerLead] = useState<LeadRow | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [updatingLeadId, setUpdatingLeadId] = useState<string | null>(null);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [deletingSelected, setDeletingSelected] = useState(false);

  useEffect(() => {
    setRows(leads);
  }, [leads]);

  useEffect(() => {
    const currentIds = new Set(rows.map((lead) => lead._id));
    setSelectedLeadIds((prev) => prev.filter((id) => currentIds.has(id)));
  }, [rows]);

  const sourceOptions = useMemo(
    () =>
      Array.from(
        new Set(
          rows
            .map((row) => row.sourceName)
            .filter((item): item is string => !!item),
        ),
      ).sort(),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    const matched = rows.filter((lead) => {
      const hasPhone = !!lead.phone?.trim();
      const websiteKind = getWebsiteKind(lead.website);

      if (contactFilter === "has" && !hasPhone) {
        return false;
      }
      if (contactFilter === "none" && hasPhone) {
        return false;
      }
      if (statusFilter !== "all" && lead.status !== statusFilter) {
        return false;
      }
      if (sentimentFilter !== "all" && lead.sentiment !== sentimentFilter) {
        return false;
      }
      if (sourceFilter !== "all" && lead.sourceName !== sourceFilter) {
        return false;
      }
      if (websiteFilter !== "all" && websiteKind !== websiteFilter) {
        return false;
      }
      if (
        followupFilter !== "all" &&
        (lead.followupStatus || "pending") !== followupFilter
      ) {
        return false;
      }

      if (!q) {
        return true;
      }

      return [
        lead.name,
        lead.email,
        lead.phone,
        lead.company,
        lead.category,
        lead.location,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    return sortByFit
      ? [...matched].sort((a, b) => (b.score || 0) - (a.score || 0))
      : matched;
  }, [
    rows,
    query,
    contactFilter,
    statusFilter,
    sentimentFilter,
    sourceFilter,
    websiteFilter,
    followupFilter,
    sortByFit,
  ]);

  const selectedInFiltered = useMemo(() => {
    const selected = new Set(selectedLeadIds);
    return filtered.filter((lead) => selected.has(lead._id)).length;
  }, [filtered, selectedLeadIds]);

  const allFilteredSelected =
    filtered.length > 0 && selectedInFiltered === filtered.length;
  const hasActiveFilters =
    query !== "" ||
    contactFilter !== "all" ||
    statusFilter !== "all" ||
    sentimentFilter !== "all" ||
    sourceFilter !== "all" ||
    websiteFilter !== "all" ||
    followupFilter !== "all";

  function resetFilters() {
    setQuery("");
    setContactFilter("all");
    setStatusFilter("all");
    setSentimentFilter("all");
    setSourceFilter("all");
    setWebsiteFilter("all");
    setFollowupFilter("all");
  }

  function openDrawer(lead: LeadRow) {
    setDrawerLead(lead);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setTimeout(() => setDrawerLead(null), 220);
  }

  function toggleLeadSelection(leadId: string) {
    setSelectedLeadIds((prev) =>
      prev.includes(leadId)
        ? prev.filter((id) => id !== leadId)
        : [...prev, leadId],
    );
  }

  function toggleSelectAllFiltered() {
    if (allFilteredSelected) {
      const filteredIds = new Set(filtered.map((lead) => lead._id));
      setSelectedLeadIds((prev) => prev.filter((id) => !filteredIds.has(id)));
      return;
    }

    setSelectedLeadIds((prev) =>
      Array.from(new Set([...prev, ...filtered.map((lead) => lead._id)])),
    );
  }

  async function deleteSelectedLeads() {
    if (!selectedLeadIds.length || deletingSelected) {
      return;
    }

    const confirmed = window.confirm(
      `Delete ${selectedLeadIds.length} selected ${selectedLeadIds.length === 1 ? "lead" : "leads"}? This action cannot be undone.`,
    );
    if (!confirmed) {
      return;
    }

    setDeletingSelected(true);

    try {
      const res = await fetch("/api/leads/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedLeadIds }),
      });

      if (!res.ok) {
        throw new Error("Failed to delete selected leads");
      }

      const selectedIds = new Set(selectedLeadIds);
      setRows((prev) => prev.filter((lead) => !selectedIds.has(lead._id)));
      setSelectedLeadIds([]);

      if (drawerLead && selectedIds.has(drawerLead._id)) {
        closeDrawer();
      }
    } catch (error) {
      console.error(error);
      alert("Could not delete selected leads");
    } finally {
      setDeletingSelected(false);
    }
  }

  async function updateFollowupStatus(lead: LeadRow, status: string) {
    setUpdatingLeadId(lead._id);
    try {
      const res = await fetch("/api/followups/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: lead._id,
          followupId: lead.followupId,
          status,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to update followup status");
      }

      const payload = await res.json();
      const updated = payload?.data as {
        id?: string;
        status?: string;
        notes?: string;
        date?: string;
      };

      setRows((prev) =>
        prev.map((item) =>
          item._id === lead._id
            ? {
                ...item,
                followupId: updated.id || item.followupId,
                followupStatus: updated.status || status,
                followupNotes: updated.notes || item.followupNotes,
                followupDate: updated.date || item.followupDate,
              }
            : item,
        ),
      );

      setDrawerLead((prev) =>
        prev && prev._id === lead._id
          ? {
              ...prev,
              followupId: updated.id || prev.followupId,
              followupStatus: updated.status || status,
              followupNotes: updated.notes || prev.followupNotes,
              followupDate: updated.date || prev.followupDate,
            }
          : prev,
      );
    } catch (error) {
      console.error(error);
      alert("Could not update followup status");
    } finally {
      setUpdatingLeadId(null);
    }
  }

  return (
    <>
      <div className="space-y-3">
        <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_170px_150px_150px] xl:grid-cols-[minmax(0,1fr)_170px_150px_150px_170px_150px_150px_auto]">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, phone, category, location"
          />

          <Select
            value={contactFilter}
            onValueChange={(value) =>
              setContactFilter(value as "all" | "has" | "none")
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {(value: string) => CONTACT_FILTER_LABELS[value] || value}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Contacts</SelectItem>
              <SelectItem value="has">Has Contact Number</SelectItem>
              <SelectItem value="none">No Contact Number</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value ?? "all")}
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {(value: string) =>
                  value === "all" ? "All Lead Status" : value
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Lead Status</SelectItem>
              <SelectItem value="new">new</SelectItem>
              <SelectItem value="contacted">contacted</SelectItem>
              <SelectItem value="qualified">qualified</SelectItem>
              <SelectItem value="proposal">proposal</SelectItem>
              <SelectItem value="negotiation">negotiation</SelectItem>
              <SelectItem value="won">won</SelectItem>
              <SelectItem value="lost">lost</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={sentimentFilter}
            onValueChange={(value) => setSentimentFilter(value ?? "all")}
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {(value: string) => (value === "all" ? "All Sentiment" : value)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sentiment</SelectItem>
              <SelectItem value="positive">positive</SelectItem>
              <SelectItem value="neutral">neutral</SelectItem>
              <SelectItem value="negative">negative</SelectItem>
              <SelectItem value="unknown">unknown</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={sourceFilter}
            onValueChange={(value) => setSourceFilter(value ?? "all")}
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {(value: string) => (value === "all" ? "All Sources" : value)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sources</SelectItem>
              {sourceOptions.map((source) => (
                <SelectItem key={source} value={source}>
                  {source}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={websiteFilter}
            onValueChange={(value) =>
              setWebsiteFilter(value as "all" | "google" | "real" | "none")
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {(value: string) => WEBSITE_FILTER_LABELS[value] || value}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Website Types</SelectItem>
              <SelectItem value="real">Real Website</SelectItem>
              <SelectItem value="google">Google Listing</SelectItem>
              <SelectItem value="none">No Website</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={followupFilter}
            onValueChange={(value) => setFollowupFilter(value ?? "all")}
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {(value: string) => (value === "all" ? "All Followup" : value)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Followup</SelectItem>
              {FOLLOWUP_STATUS_OPTIONS.map((status) => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant="secondary"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
          >
            Clear Filters
          </Button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <p className="text-muted-foreground">
            {selectedLeadIds.length} selected
            {filtered.length
              ? ` (${selectedInFiltered} in current filter)`
              : ""}
          </p>
          <Button
            variant="destructive"
            onClick={deleteSelectedLeads}
            disabled={!selectedLeadIds.length || deletingSelected}
          >
            {deletingSelected
              ? "Deleting..."
              : `Delete Selected (${selectedLeadIds.length})`}
          </Button>
        </div>

        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allFilteredSelected}
                    aria-label="Select all visible leads"
                    onCheckedChange={toggleSelectAllFiltered}
                  />
                </TableHead>
                <TableHead>SN</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>
                  <button
                    type="button"
                    className="font-medium hover:underline"
                    title="AI fit score (1-10). Click to sort."
                    onClick={() => setSortByFit((v) => !v)}
                  >
                    Fit{sortByFit ? " ↓" : ""}
                  </button>
                </TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Reviews</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Followup</TableHead>
                <TableHead>Website</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Sentiment</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={15}
                    className="h-24 text-center text-muted-foreground"
                  >
                    No leads match the current filters.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((lead, index) => (
                  <TableRow
                    key={lead._id}
                    className="cursor-pointer"
                    onClick={() => openDrawer(lead)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedLeadIds.includes(lead._id)}
                        aria-label={`Select ${lead.name}`}
                        onCheckedChange={() => toggleLeadSelection(lead._id)}
                      />
                    </TableCell>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell>
                      <span className="font-semibold text-primary">
                        {lead.name}
                      </span>
                      {lead.repliedAt ? (
                        <Badge
                          variant="outline"
                          className={cn("ml-2", tone("success"))}
                        >
                          replied
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell title={lead.scoreReason}>
                      {lead.score ? (
                        <Badge
                          variant="outline"
                          className={scoreTone(lead.score)}
                        >
                          {lead.score}/10
                        </Badge>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {lead.category || "-"}
                    </TableCell>
                    <TableCell>{lead.rating || "-"}</TableCell>
                    <TableCell>{lead.reviewsCount || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {lead.phone || "-"}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Select
                        value={lead.followupStatus || "pending"}
                        disabled={updatingLeadId === lead._id}
                        onValueChange={(value) =>
                          value && updateFollowupStatus(lead, value)
                        }
                      >
                        <SelectTrigger size="sm" className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FOLLOWUP_STATUS_OPTIONS.map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {lead.website
                        ? (() => {
                            const meta = getWebsiteMeta(lead.website);
                            return (
                              <a
                                className={`inline-block whitespace-nowrap text-sm font-semibold underline-offset-2 hover:underline ${meta.toneClass}`}
                                href={lead.website}
                                target="_blank"
                                rel="noreferrer noopener"
                                title={meta.title}
                                onClick={(e) => e.stopPropagation()}
                              >
                                {meta.label}
                              </a>
                            );
                          })()
                        : "-"}
                    </TableCell>
                    <TableCell>{lead.company || "-"}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={leadStatusTone(lead.status)}
                      >
                        {lead.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={sentimentTone(lead.sentiment)}
                      >
                        {lead.sentiment}
                      </Badge>
                    </TableCell>
                    <TableCell>{lead.sourceName || "-"}</TableCell>
                    <TableCell>{lead.updatedAt || "-"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Sheet
        open={drawerOpen}
        onOpenChange={(open) => {
          if (!open) {
            closeDrawer();
          }
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          {drawerLead ? (
            <>
              <SheetHeader>
                <SheetTitle>{drawerLead.name}</SheetTitle>
                <SheetDescription>
                  {drawerLead.category || "Lead details"}
                </SheetDescription>
              </SheetHeader>

              <div className="grid gap-3 px-4 md:grid-cols-2">
                <DetailItem label="Title" value={drawerLead.name} />
                <DetailItem label="Company" value={drawerLead.company} />
                <DetailItem label="Category" value={drawerLead.category} />
                <DetailItem label="Phone" value={drawerLead.phone} />
                <DetailItem label="Email" value={drawerLead.email} />
                <DetailItem label="Location" value={drawerLead.location} />
                <DetailItem
                  label="AI Fit"
                  value={
                    drawerLead.score
                      ? `${drawerLead.score}/10 — ${drawerLead.scoreReason || ""}`
                      : undefined
                  }
                />
                <DetailItem
                  label="Replied"
                  value={
                    drawerLead.repliedAt
                      ? `${drawerLead.repliedAt}: ${drawerLead.replySnippet || ""}`
                      : undefined
                  }
                />
                <DetailItem label="Rating" value={drawerLead.rating} />
                <DetailItem label="Reviews" value={drawerLead.reviewsCount} />
                <DetailItem label="Lead Status" value={drawerLead.status} />
                <DetailItem label="Sentiment" value={drawerLead.sentiment} />
                <DetailItem
                  label="Followup Status"
                  value={drawerLead.followupStatus}
                />
                <DetailItem
                  label="Followup Date"
                  value={drawerLead.followupDate}
                />
                <DetailItem label="Source" value={drawerLead.sourceName} />
                <DetailItem label="Updated" value={drawerLead.updatedAt} />
              </div>

              <div className="mx-4 rounded-lg border bg-muted/40 p-3">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Followup Notes
                </p>
                <p className="mt-1 text-sm whitespace-pre-wrap">
                  {drawerLead.followupNotes || "No followup notes available."}
                </p>
              </div>

              <div className="mx-4 rounded-lg border bg-muted/40 p-3">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Website
                </p>
                {drawerLead.website ? (
                  (() => {
                    const meta = getWebsiteMeta(drawerLead.website);
                    return (
                      <a
                        className={`mt-1 inline-block text-sm font-semibold break-all underline-offset-2 hover:underline ${meta.toneClass}`}
                        href={drawerLead.website}
                        target="_blank"
                        rel="noreferrer noopener"
                        title={meta.title}
                      >
                        {drawerLead.website}
                      </a>
                    );
                  })()
                ) : (
                  <p className="mt-1 text-sm">-</p>
                )}
              </div>

              <div className="mx-4 rounded-lg border bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Website audit
                  </p>
                  {drawerLead.auditScore !== undefined ? (
                    <span
                      className={`text-lg font-semibold tabular-nums ${drawerLead.auditScore >= 80 ? "text-success" : drawerLead.auditScore >= 50 ? "text-warning-foreground" : "text-destructive"}`}
                    >
                      {drawerLead.auditScore}/100
                    </span>
                  ) : null}
                </div>
                {drawerLead.auditUrl ? (
                  <>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm">
                      {(drawerLead.auditIssues || []).map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                      {drawerLead.auditIssues?.length ? null : (
                        <li>No problems found.</li>
                      )}
                    </ul>
                    <a
                      className="mt-2 inline-block text-sm font-semibold text-primary hover:underline"
                      href={drawerLead.auditUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open report
                    </a>
                  </>
                ) : (
                  <div className="mt-1 space-y-2">
                    <p className="text-sm text-muted-foreground">
                      {drawerLead.website
                        ? "Not audited yet."
                        : "No website to audit."}
                    </p>
                    {drawerLead.website ? (
                      <Button
                        size="sm"
                        disabled={auditing}
                        onClick={async () => {
                          setAuditing(true);
                          const res = await fetch(
                            `/api/leads/${drawerLead._id}/audit`,
                            { method: "POST" },
                          );
                          const payload = await res.json().catch(() => null);
                          setAuditing(false);
                          if (!res.ok || !payload?.data?.audit) {
                            alert(
                              payload?.message || "Could not audit the website",
                            );
                            return;
                          }
                          const audit = payload.data.audit as {
                            score: number;
                            issues: Array<{ title: string }>;
                          };
                          setDrawerLead({
                            ...drawerLead,
                            auditScore: audit.score,
                            auditIssues: audit.issues
                              .slice(0, 3)
                              .map((issue) => issue.title),
                            auditUrl: payload.data.reportUrl,
                          });
                          router.refresh();
                        }}
                      >
                        {auditing ? "Checking…" : "Run audit"}
                      </Button>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="mx-4 rounded-lg border bg-muted/40 p-3">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Custom Fields
                </p>
                <pre className="mt-1 max-h-64 overflow-auto text-xs whitespace-pre-wrap">
                  {drawerLead.customFieldsText || "No extra fields"}
                </pre>
              </div>

              <div className="flex flex-wrap gap-4 px-4 pb-4">
                {drawerLead.repliedAt ? (
                  <Link
                    className="text-sm font-semibold text-primary underline-offset-2 hover:underline"
                    href={`/leads/${drawerLead._id}`}
                  >
                    Reply with AI
                  </Link>
                ) : null}
                <Link
                  className="text-sm font-semibold text-primary underline-offset-2 hover:underline"
                  href={`/leads/${drawerLead._id}`}
                >
                  Open full lead page
                </Link>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
