"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Globe, Loader2, Sparkles } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectFormValues } from "@/lib/project-fields";

type FieldName = keyof ProjectFormValues;

type FieldConfig = {
  name: FieldName;
  label: string;
  placeholder?: string;
  multiline?: boolean;
  type?: string;
  required?: boolean;
};

const SECTIONS: Array<{ title: string; description: string; columns?: boolean; fields: FieldConfig[] }> = [
  {
    title: "Business details",
    description: "Who you are. The contact email is used as the reply-to address on outreach emails.",
    columns: true,
    fields: [
      { name: "businessName", label: "Business name", placeholder: "Acme Studio", required: true },
      { name: "productName", label: "Product / service name", placeholder: "Acme Website Care" },
      { name: "companyName", label: "Company name", placeholder: "Acme Studio Pvt. Ltd." },
      { name: "address", label: "Address", placeholder: "Kathmandu, Nepal" },
      { name: "email", label: "Contact email", placeholder: "hello@acme.com", type: "email" },
      { name: "phone", label: "Phone", placeholder: "+977 ..." },
    ],
  },
  {
    title: "About the business",
    description: "The AI uses this to explain, in each email, how you can help the prospect.",
    fields: [
      { name: "description", label: "What the business does", multiline: true, placeholder: "2-4 sentences about the business and who it serves" },
      { name: "services", label: "Products / services", multiline: true, placeholder: "Web design, SEO, mobile apps, ..." },
      { name: "targetAudience", label: "Ideal customers", multiline: true, placeholder: "Restaurants, clinics and small agencies in ..." },
      { name: "uniqueSellingPoints", label: "Why choose you", multiline: true, placeholder: "Results, notable clients, years of experience, guarantees" },
    ],
  },
  {
    title: "Outreach",
    description: "How emails are signed and which leads the AI should look for.",
    fields: [
      { name: "senderName", label: "Sender name (signs the emails)", placeholder: "Jane Doe" },
      { name: "tone", label: "Email tone", placeholder: "Friendly, concise, no hard sell" },
      { name: "signature", label: "Email signature", multiline: true, placeholder: "Jane Doe\nFounder, Acme Studio\nhello@acme.com · acme.com" },
      { name: "bookingLink", label: "Booking link (used in AI replies)", placeholder: "https://calendly.com/you/intro-call" },
      {
        name: "pricing",
        label: "Pricing / rates (used in AI replies)",
        multiline: true,
        placeholder: "Websites from $1,500. SEO from $300/month. Care plan $49/month.",
      },
      {
        name: "leadSearchQuery",
        label: "Who should the AI find leads for?",
        multiline: true,
        placeholder: "Small businesses in the US and UK with outdated websites that need a redesign",
      },
    ],
  },
];

export function ProjectForm({ mode, projectId, initialValues }: { mode: "create" | "edit"; projectId?: string; initialValues: ProjectFormValues }) {
  const router = useRouter();
  const [values, setValues] = useState<ProjectFormValues>(initialValues);
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState("");
  const [scanError, setScanError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(name: FieldName, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  async function scanWebsite() {
    if (!values.website.trim() || scanning) {
      return;
    }
    setScanning(true);
    setScanMessage("");
    setScanError("");
    try {
      const res = await fetch("/api/projects/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: values.website }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || "Could not scan that website");
      }

      const { fields, pagesScanned, website } = payload.data as {
        fields: Partial<Record<FieldName, string>>;
        pagesScanned: string[];
        website: string;
      };
      let filled = 0;
      const next = { ...values, website: website || values.website };
      for (const [key, value] of Object.entries(fields) as Array<[FieldName, string]>) {
        if (value && !values[key]?.trim()) {
          next[key] = value;
          filled += 1;
        }
      }
      setValues(next);
      setScanMessage(
        `Scanned ${pagesScanned.length} page${pagesScanned.length === 1 ? "" : "s"} and filled ${filled} empty field${filled === 1 ? "" : "s"}. Review everything below before saving.`,
      );
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Could not scan that website");
    } finally {
      setScanning(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch(mode === "create" ? "/api/projects" : `/api/projects/${projectId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || "Could not save project");
      }
      if (mode === "create") {
        window.location.assign("/dashboard");
        return;
      }
      router.push("/projects");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save project");
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Website</CardTitle>
          <CardDescription>
            Paste the business website and let AI read it to fill in the details below. You can edit everything afterwards.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Globe className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-8"
                value={values.website}
                onChange={(e) => update("website", e.target.value)}
                placeholder="https://example.com"
                inputMode="url"
              />
            </div>
            <Button type="button" variant="secondary" onClick={scanWebsite} disabled={scanning || !values.website.trim()}>
              {scanning ? <Loader2 className="animate-spin" /> : <Sparkles />}
              {scanning ? "Scanning website…" : "Scan website with AI"}
            </Button>
          </div>
          {scanning ? <p className="text-sm text-muted-foreground">Reading the homepage and key pages — this usually takes 10-30 seconds.</p> : null}
          {scanMessage ? (
            <Alert>
              <Sparkles />
              <AlertDescription>{scanMessage}</AlertDescription>
            </Alert>
          ) : null}
          {scanError ? (
            <Alert variant="destructive">
              <AlertDescription>{scanError}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      {SECTIONS.map((section) => (
        <Card key={section.title}>
          <CardHeader>
            <CardTitle>{section.title}</CardTitle>
            <CardDescription>{section.description}</CardDescription>
          </CardHeader>
          <CardContent className={section.columns ? "grid gap-4 md:grid-cols-2" : "space-y-4"}>
            {section.fields.map((field) => (
              <div key={field.name} className="space-y-1.5">
                <Label htmlFor={`project-${field.name}`}>
                  {field.label}
                  {field.required ? <span className="text-destructive">*</span> : null}
                </Label>
                {field.multiline ? (
                  <Textarea
                    id={`project-${field.name}`}
                    rows={3}
                    value={values[field.name]}
                    onChange={(e) => update(field.name, e.target.value)}
                    placeholder={field.placeholder}
                  />
                ) : (
                  <Input
                    id={`project-${field.name}`}
                    type={field.type || "text"}
                    value={values[field.name]}
                    onChange={(e) => update(field.name, e.target.value)}
                    placeholder={field.placeholder}
                    required={field.required}
                    minLength={field.required ? 2 : undefined}
                  />
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex justify-end gap-2">
        <Link href="/projects" className={buttonVariants({ variant: "secondary" })}>
          Cancel
        </Link>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : null}
          {mode === "create" ? "Create project" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
