import { redirect } from "next/navigation";

// Import now lives on the Sources page; keep old links and bookmarks working.
export default function ImportPage() {
  redirect("/sources#import");
}
