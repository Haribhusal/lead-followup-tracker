import { redirect } from "next/navigation";

// Cold Emails was renamed to Emails; keep old links and bookmarks working.
export default function ColdEmailsRedirect() {
  redirect("/emails");
}
