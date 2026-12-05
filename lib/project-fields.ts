import { z } from "zod";

export const PROJECT_FIELDS = [
  "businessName",
  "productName",
  "companyName",
  "website",
  "address",
  "email",
  "phone",
  "senderName",
  "description",
  "services",
  "targetAudience",
  "uniqueSellingPoints",
  "tone",
  "signature",
  "bookingLink",
  "pricing",
] as const;

export type ProjectField = (typeof PROJECT_FIELDS)[number];

export type ProjectProfile = { id: string; disabled: boolean; isDemo: boolean } & Record<ProjectField, string>;

export type ProjectFormValues = Record<ProjectField, string> & { leadSearchQuery: string };

const short = z.string().trim().max(300).optional().default("");
const long = z.string().trim().max(5000).optional().default("");

export const projectInputSchema = z.object({
  businessName: z.string().trim().min(2, "Business name is required").max(200),
  productName: short,
  companyName: short,
  website: z.string().trim().max(500).optional().default(""),
  address: short,
  email: short,
  phone: short,
  senderName: short,
  description: long,
  services: long,
  targetAudience: long,
  uniqueSellingPoints: long,
  tone: short,
  signature: long,
  bookingLink: z.string().trim().max(500).optional().default(""),
  pricing: long,
  leadSearchQuery: z.string().trim().max(2000).optional().default(""),
});

export type ProjectInput = z.infer<typeof projectInputSchema>;

export function emptyProjectForm(): ProjectFormValues {
  const values = { leadSearchQuery: "" } as ProjectFormValues;
  for (const field of PROJECT_FIELDS) {
    values[field] = "";
  }
  return values;
}

export function buildSenderProfile(project: Record<ProjectField, string>) {
  const lines: string[] = [];
  const add = (label: string, value: string) => {
    if (value.trim()) {
      lines.push(`${label}: ${value.trim()}`);
    }
  };

  add("Business", project.businessName);
  add("Product", project.productName);
  add("Company", project.companyName);
  add("Website", project.website);
  add("Address", project.address);
  add("Contact email", project.email);
  add("Phone", project.phone);
  add("Sender (signs the emails)", project.senderName);
  add("About", project.description);
  add("Services / offerings", project.services);
  add("Ideal customers", project.targetAudience);
  add("Why choose us", project.uniqueSellingPoints);
  add("Tone for outreach", project.tone || "Professional, concise, specific to the recipient — not generic spam.");
  add("Email signature to use", project.signature);
  add("Booking link (for calls)", project.bookingLink);
  add("Pricing / rates", project.pricing);

  return lines.join("\n");
}
