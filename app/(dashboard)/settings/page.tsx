import { Card } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <main className="grid gap-4 md:grid-cols-2">
      <Card>
        <h2 className="text-lg font-semibold">Theme</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">Light and dark palettes now use shared semantic color tokens across all pages/components.</p>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">Security Checklist</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--text-muted)]">
          <li>JWT-based sessions via NextAuth</li>
          <li>CSRF protection from NextAuth APIs</li>
          <li>Zod validation on request payloads</li>
          <li>File import type gating on UI and API</li>
        </ul>
      </Card>
    </main>
  );
}
