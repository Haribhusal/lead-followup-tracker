"use client";

import Papa from "papaparse";
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

const SYSTEM_FIELDS = ["name", "email", "phone", "company", "website", "industry", "location"];

type ParsedRow = Record<string, unknown>;

function toText(value: unknown) {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  return "";
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function ImportForm() {
  const [sourceName, setSourceName] = useState("");
  const [fileType, setFileType] = useState<"csv" | "excel" | "json">("csv");
  const [allRows, setAllRows] = useState<ParsedRow[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [rawText, setRawText] = useState("");
  const [loading, setLoading] = useState(false);

  const headers = useMemo(() => {
    if (!allRows.length) {
      return [];
    }
    const keys = new Set<string>();
    allRows.forEach((row) => {
      Object.keys(row).forEach((key) => keys.add(key));
    });
    return Array.from(keys);
  }, [allRows]);

  const previewRows = useMemo(() => allRows.slice(0, 5), [allRows]);

  async function onFileSelected(file: File | null) {
    if (!file) {
      return;
    }

    if (fileType === "csv") {
      const text = await file.text();
      setRawText(text);
      const parsed = Papa.parse<ParsedRow>(text, { header: true, skipEmptyLines: true });
      setAllRows(parsed.data);
      return;
    }

    if (fileType === "json") {
      const text = await file.text();
      setRawText(text);
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : parsed.leads;
      setAllRows(arr || []);
      return;
    }

    const bytes = await file.arrayBuffer();
    const wb = XLSX.read(bytes, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const parsed = XLSX.utils.sheet_to_json<ParsedRow>(ws, { defval: "" });
    setAllRows(parsed);
    setRawText(arrayBufferToBase64(bytes));
  }

  async function submitImport() {
    if (!sourceName || !allRows.length) {
      return;
    }

    setLoading(true);
    try {
      let endpoint = "/api/imports/csv";
      const payload: Record<string, unknown> = { name: sourceName, mapping };

      if (fileType === "csv") {
        payload.csvText = rawText;
      } else if (fileType === "json") {
        payload.leads = JSON.parse(rawText);
        endpoint = "/api/imports/json";
      } else {
        payload.base64File = rawText;
        endpoint = "/api/imports/excel";
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error("Import failed");
      }

      window.location.href = "/sources";
    } catch (error) {
      console.error(error);
      alert("Import failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Input placeholder="Source name" value={sourceName} onChange={(e) => setSourceName(e.target.value)} />
        <select
          value={fileType}
          onChange={(e) => setFileType(e.target.value as "csv" | "excel" | "json")}
          className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <option value="csv">CSV</option>
          <option value="excel">Excel</option>
          <option value="json">JSON</option>
        </select>
        <Input type="file" accept={fileType === "csv" ? ".csv" : fileType === "excel" ? ".xls,.xlsx" : ".json"} onChange={(e) => onFileSelected(e.target.files?.[0] || null)} />
      </div>

      {headers.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Column Mapping</h3>
          <div className="grid gap-2 md:grid-cols-2">
            {headers.map((header) => (
              <label key={header} className="flex items-center gap-2 text-sm">
                <span className="w-40 truncate">{header}</span>
                <select
                  value={mapping[header] || ""}
                  onChange={(e) => setMapping((prev) => ({ ...prev, [header]: e.target.value }))}
                  className="h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <option value="">Ignore</option>
                  {SYSTEM_FIELDS.map((field) => (
                    <option key={field} value={field}>
                      {field}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
            <Table>
              <THead>
                <TR>
                  {headers.map((header) => (
                    <TH key={header}>{header}</TH>
                  ))}
                </TR>
              </THead>
              <TBody>
                {previewRows.map((row, idx) => (
                  <TR key={idx}>
                    {headers.map((header) => (
                      <TD key={header}>{toText(row[header])}</TD>
                    ))}
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        </div>
      )}

      <Button onClick={submitImport} disabled={loading || !allRows.length}>
        {loading ? "Importing..." : "Import to Database"}
      </Button>
    </div>
  );
}
