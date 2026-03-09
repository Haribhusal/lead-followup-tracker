"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export function LeadNotesEditor({ leadId }: { leadId: string }) {
  const [saving, setSaving] = useState(false);
  const editor = useEditor({
    extensions: [StarterKit],
    content: "<p>Add your lead note...</p>",
    immediatelyRender: false,
  });

  async function saveNote() {
    if (!editor) {
      return;
    }

    setSaving(true);
    try {
      await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId,
          content: editor.getHTML(),
        }),
      });
      editor.commands.clearContent();
      editor.commands.focus();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <EditorContent editor={editor} className="prose max-w-none min-h-[120px] rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 prose-p:text-[var(--text-muted)]" />
      <div className="mt-3 flex justify-end">
        <Button onClick={saveNote} disabled={saving || !editor}>
          {saving ? "Saving..." : "Save Note"}
        </Button>
      </div>
    </div>
  );
}
