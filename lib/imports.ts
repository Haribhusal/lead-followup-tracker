import Papa from "papaparse";
import * as XLSX from "xlsx";

export type RawLead = Record<string, unknown>;

const defaultMapping: Record<string, string> = {
  "full name": "name",
  name: "name",
  "lead name": "name",
  title: "name",
  fullname: "name",
  "first name": "firstName",
  firstname: "firstName",
  "last name": "lastName",
  lastname: "lastName",
  email: "email",
  "email address": "email",
  phone: "phone",
  "phone number": "phone",
  mobile: "phone",
  company: "company",
  organization: "company",
  url: "website",
  street: "location",
  category: "industry",
  "category name": "industry",
  categoryname: "industry",
  categories: "tags",
  "total score": "rating",
  totalscore: "rating",
  "reviews count": "reviewsCount",
  reviewscount: "reviewsCount",
  website: "website",
  industry: "industry",
  location: "location",
};

export function normalizeRows(rows: RawLead[], mapping?: Record<string, string>) {
  const coreFields = new Set([
    "name",
    "email",
    "phone",
    "company",
    "industry",
    "website",
    "location",
    "tags",
    "customFields",
    "status",
    "sentiment",
  ]);

  function cleanKey(key: string) {
    return key
      .trim()
      .toLowerCase()
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ");
  }

  function cleanValue(value: unknown) {
    return typeof value === "string" ? value.trim() : value;
  }

  function isEmpty(value: unknown) {
    if (value === null || value === undefined) {
      return true;
    }
    if (typeof value === "string") {
      return value.trim().length === 0;
    }
    return false;
  }

  const userMap = new Map<string, string>();
  if (mapping) {
    for (const [from, to] of Object.entries(mapping)) {
      if (!to) {
        continue;
      }
      userMap.set(from, to);
      userMap.set(cleanKey(from), to);
    }
  }

  return rows
    .map((row, index) => {
      const normalized: Record<string, unknown> = {
        status: "new",
        sentiment: "unknown",
        customFields: {},
      };

      const rowLookup = new Map<string, string>();
      let hasAnyData = false;

      for (const [key, value] of Object.entries(row)) {
        const normalizedKey = cleanKey(key);
        const cleanedValue = cleanValue(value);

        if (!isEmpty(cleanedValue)) {
          hasAnyData = true;
        }

        if (typeof cleanedValue === "string" && cleanedValue) {
          rowLookup.set(normalizedKey, cleanedValue);
        }

        const target = userMap.get(key) || userMap.get(normalizedKey) || defaultMapping[normalizedKey];
        if (!target) {
          if (!isEmpty(cleanedValue)) {
            (normalized.customFields as Record<string, unknown>)[key] = cleanedValue;
          }
          continue;
        }

        if (target === "firstName" || target === "lastName") {
          (normalized.customFields as Record<string, unknown>)[target] = cleanedValue;
          continue;
        }

        if (coreFields.has(target)) {
          normalized[target] = cleanedValue;
        } else if (!isEmpty(cleanedValue)) {
          (normalized.customFields as Record<string, unknown>)[target] = cleanedValue;
        }
      }

      const firstName = (normalized.customFields as Record<string, unknown>).firstName;
      const lastName = (normalized.customFields as Record<string, unknown>).lastName;

      if (!normalized.location) {
        const street = rowLookup.get("street");
        const city = rowLookup.get("city");
        const state = rowLookup.get("state");
        const countryCode = rowLookup.get("countrycode");
        const composedLocation = [street, city, state, countryCode].filter(Boolean).join(", ").trim();
        if (composedLocation) {
          normalized.location = composedLocation;
        }
      }

      const derivedName =
        (typeof normalized.name === "string" && normalized.name.trim()) ||
        rowLookup.get("full name") ||
        rowLookup.get("lead name") ||
        rowLookup.get("name") ||
        `${typeof firstName === "string" ? firstName : ""} ${typeof lastName === "string" ? lastName : ""}`.trim() ||
        (typeof normalized.company === "string" && normalized.company.trim()) ||
        (typeof normalized.email === "string" && normalized.email.trim()) ||
        `Lead ${index + 1}`;

      normalized.name = derivedName;

      if (typeof normalized.tags === "string") {
        normalized.tags = normalized.tags
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
      }

      if (!hasAnyData) {
        return null;
      }

      return normalized;
    })
    .filter((row): row is Record<string, unknown> => row !== null);
}

export function parseCsvText(csvText: string) {
  const parsed = Papa.parse<RawLead>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim(),
  });

  if (parsed.errors.length > 0) {
    throw new Error(parsed.errors[0]?.message || "Failed to parse CSV");
  }

  return parsed.data;
}

export function parseExcelBuffer(buffer: ArrayBuffer) {
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheet = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheet];
  return XLSX.utils.sheet_to_json<RawLead>(worksheet, { defval: "" });
}
