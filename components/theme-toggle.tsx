"use client";

import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";

// The theme class is set on <html> before first paint (see app/layout.tsx). This button renders the same
// markup on server and client and lets CSS (`dark:`) pick the icon and label, so there is no hydration mismatch.
export function ThemeToggle() {
  function toggleTheme() {
    const root = document.documentElement;
    const next = root.classList.contains("dark") ? "light" : "dark";
    root.classList.remove("light", "dark");
    root.classList.add(next);
    localStorage.setItem("theme-mode", next);
  }

  return (
    <Button className="w-full justify-start gap-2" variant="secondary" onClick={toggleTheme}>
      <Moon className="h-4 w-4 dark:hidden" />
      <Sun className="hidden h-4 w-4 dark:block" />
      <span className="dark:hidden">Dark Theme</span>
      <span className="hidden dark:inline">Light Theme</span>
    </Button>
  );
}
