"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

type LeadRow = {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  category?: string;
  rating?: string;
  reviewsCount?: string;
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
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-sm text-[var(--text)]">{value || "-"}</p>
    </div>
  );
}

const FOLLOWUP_STATUS_OPTIONS = ["pending", "in-progress", "completed", "cancelled"];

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
    return { label: "-", toneClass: "text-[var(--text-muted)]", title: "" };
  }

  const google = isGoogleLink(url);
  if (google) {
    return {
      label: "Google Listing",
      toneClass: "text-amber-600",
      title: url,
    };
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./i, "");
    return {
      label: host || "Real Website",
      toneClass: "text-cyan-700",
      title: url,
    };
  } catch {
    return {
      label: "Real Website",
      toneClass: "text-cyan-700",
      title: url,
    };
  }
}

export function LeadTable({ leads }: { leads: LeadRow[] }) {
  const [query, setQuery] = useState("");
  const [contactFilter, setContactFilter] = useState<"all" | "has" | "none">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sentimentFilter, setSentimentFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [websiteFilter, setWebsiteFilter] = useState<"all" | "google" | "real" | "none">("all");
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
    () => Array.from(new Set(rows.map((row) => row.sourceName).filter((item): item is string => !!item))).sort(),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return rows.filter((lead) => {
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
      if (followupFilter !== "all" && (lead.followupStatus || "pending") !== followupFilter) {
        return false;
      }

      if (!q) {
        return true;
      }

      return [lead.name, lead.email, lead.phone, lead.company, lead.category, lead.location].join(" ").toLowerCase().includes(q);
    });
  }, [rows, query, contactFilter, statusFilter, sentimentFilter, sourceFilter, websiteFilter, followupFilter]);

  const selectedInFiltered = useMemo(() => {
    const selected = new Set(selectedLeadIds);
    return filtered.filter((lead) => selected.has(lead._id)).length;
  }, [filtered, selectedLeadIds]);

  const allFilteredSelected = filtered.length > 0 && selectedInFiltered === filtered.length;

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
    requestAnimationFrame(() => setDrawerOpen(true));
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setTimeout(() => setDrawerLead(null), 220);
  }

  function toggleLeadSelection(leadId: string) {
    setSelectedLeadIds((prev) => (prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId]));
  }

  function toggleSelectAllFiltered() {
    if (allFilteredSelected) {
      const filteredIds = new Set(filtered.map((lead) => lead._id));
      setSelectedLeadIds((prev) => prev.filter((id) => !filteredIds.has(id)));
      return;
    }

    setSelectedLeadIds((prev) => Array.from(new Set([...prev, ...filtered.map((lead) => lead._id)])));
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
      const updated = payload?.data as { id?: string; status?: string; notes?: string; date?: string };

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
        <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_220px_180px_170px] xl:grid-cols-[minmax(0,1fr)_220px_180px_170px_180px_170px_170px_auto]">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title, phone, category, location" />
          <select
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            value={contactFilter}
            onChange={(e) => setContactFilter(e.target.value as "all" | "has" | "none")}
          >
            <option value="all">All Contacts</option>
            <option value="has">Has Contact Number</option>
            <option value="none">No Contact Number</option>
          </select>
          <select
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Lead Status</option>
            <option value="new">new</option>
            <option value="contacted">contacted</option>
            <option value="qualified">qualified</option>
            <option value="proposal">proposal</option>
            <option value="negotiation">negotiation</option>
            <option value="won">won</option>
            <option value="lost">lost</option>
          </select>
          <select
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            value={sentimentFilter}
            onChange={(e) => setSentimentFilter(e.target.value)}
          >
            <option value="all">All Sentiment</option>
            <option value="positive">positive</option>
            <option value="neutral">neutral</option>
            <option value="negative">negative</option>
            <option value="unknown">unknown</option>
          </select>
          <select
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
          >
            <option value="all">All Sources</option>
            {sourceOptions.map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </select>
          <select
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            value={websiteFilter}
            onChange={(e) => setWebsiteFilter(e.target.value as "all" | "google" | "real" | "none")}
          >
            <option value="all">All Website Types</option>
            <option value="real">Real Website</option>
            <option value="google">Google Listing</option>
            <option value="none">No Website</option>
          </select>
          <select
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            value={followupFilter}
            onChange={(e) => setFollowupFilter(e.target.value)}
          >
            <option value="all">All Followup</option>
            {FOLLOWUP_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <Button variant="secondary" onClick={resetFilters}>
            Clear Filters
          </Button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm">
          <p className="text-[var(--text-muted)]">
            {selectedLeadIds.length} selected{filtered.length ? ` (${selectedInFiltered} in current filter)` : ""}
          </p>
          <Button variant="destructive" onClick={deleteSelectedLeads} disabled={!selectedLeadIds.length || deletingSelected}>
            {deletingSelected ? "Deleting..." : `Delete Selected (${selectedLeadIds.length})`}
          </Button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <Table>
            <THead>
              <TR>
                <TH className="w-10">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    aria-label="Select all visible leads"
                    onChange={toggleSelectAllFiltered}
                  />
                </TH>
                <TH>SN</TH>
                <TH>Title</TH>
                <TH>Category</TH>
                <TH>Rating</TH>
                <TH>Reviews</TH>
                <TH>Phone</TH>
                <TH>Followup</TH>
                <TH>Website</TH>
                <TH>Company</TH>
                <TH>Status</TH>
                <TH>Sentiment</TH>
                <TH>Source</TH>
                <TH>Updated</TH>
              </TR>
            </THead>
            <TBody>
              {filtered.map((lead, index) => (
                <TR key={lead._id} className="cursor-pointer hover:bg-[var(--surface-muted)]" onClick={() => openDrawer(lead)}>
                  <TD onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedLeadIds.includes(lead._id)}
                      aria-label={`Select ${lead.name}`}
                      onChange={() => toggleLeadSelection(lead._id)}
                    />
                  </TD>
                  <TD>{index + 1}</TD>
                  <TD>
                    <span className="font-semibold text-[var(--primary)]">{lead.name}</span>
                  </TD>
                  <TD className="whitespace-nowrap">{lead.category || "-"}</TD>
                  <TD>{lead.rating || "-"}</TD>
                  <TD>{lead.reviewsCount || "-"}</TD>
                  <TD className="whitespace-nowrap">{lead.phone || "-"}</TD>
                  <TD>
                    <select
                      className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
                      value={lead.followupStatus || "pending"}
                      disabled={updatingLeadId === lead._id}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateFollowupStatus(lead, e.target.value)}
                    >
                      {FOLLOWUP_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </TD>
                  <TD className="whitespace-nowrap">
                    {lead.website ? (
                      (() => {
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
                    ) : (
                      "-"
                    )}
                  </TD>
                  <TD>{lead.company || "-"}</TD>
                  <TD>
                    <Badge>{lead.status}</Badge>
                  </TD>
                  <TD>
                    <Badge>{lead.sentiment}</Badge>
                  </TD>
                  <TD>{lead.sourceName || "-"}</TD>
                  <TD>{lead.updatedAt || "-"}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      </div>

      {drawerLead ? (
        <div className="fixed inset-0 z-50">
          <button
            className={`absolute inset-0 bg-black/40 transition-opacity duration-200 ${drawerOpen ? "opacity-100" : "opacity-0"}`}
            onClick={closeDrawer}
            aria-label="Close lead drawer"
          />
          <aside
            className={`absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto border-l border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl transition-transform duration-200 ${
              drawerOpen ? "translate-x-0" : "translate-x-full"
            }`}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold">{drawerLead.name}</h3>
                <p className="text-sm text-[var(--text-muted)]">{drawerLead.category || "Lead details"}</p>
              </div>
              <Button variant="secondary" onClick={closeDrawer}>
                Close
              </Button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <DetailItem label="Title" value={drawerLead.name} />
              <DetailItem label="Company" value={drawerLead.company} />
              <DetailItem label="Category" value={drawerLead.category} />
              <DetailItem label="Phone" value={drawerLead.phone} />
              <DetailItem label="Email" value={drawerLead.email} />
              <DetailItem label="Location" value={drawerLead.location} />
              <DetailItem label="Rating" value={drawerLead.rating} />
              <DetailItem label="Reviews" value={drawerLead.reviewsCount} />
              <DetailItem label="Lead Status" value={drawerLead.status} />
              <DetailItem label="Sentiment" value={drawerLead.sentiment} />
              <DetailItem label="Followup Status" value={drawerLead.followupStatus} />
              <DetailItem label="Followup Date" value={drawerLead.followupDate} />
              <DetailItem label="Source" value={drawerLead.sourceName} />
              <DetailItem label="Updated" value={drawerLead.updatedAt} />
            </div>

            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Followup Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--text)]">{drawerLead.followupNotes || "No followup notes available."}</p>
            </div>

            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Website</p>
              {drawerLead.website ? (
                (() => {
                  const meta = getWebsiteMeta(drawerLead.website);
                  return (
                    <a
                      className={`mt-1 inline-block break-all text-sm font-semibold underline-offset-2 hover:underline ${meta.toneClass}`}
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

            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Custom Fields</p>
              <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap text-xs text-[var(--text)]">{drawerLead.customFieldsText || "No extra fields"}</pre>
            </div>

            <div className="mt-4">
              <Link className="text-sm font-semibold text-[var(--primary)] underline-offset-2 hover:underline" href={`/leads/${drawerLead._id}`}>
                Open full lead page
              </Link>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
