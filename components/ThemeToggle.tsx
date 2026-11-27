"use client";

import { useEffect, useState } from "react";

type ThemePref = "light" | "dark" | "system";

/// Stored per-device in localStorage, not in the shared Settings table —
/// different family members' phones/browsers may reasonably want different
/// themes, unlike water/sleep goals which are the same for everyone.
const STORAGE_KEY = "theme";

function applyTheme(pref: ThemePref) {
  const isDark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const el = document.documentElement;
  el.classList.remove("dark", "light");
  el.classList.add(isDark ? "dark" : "light");
}

export function ThemeToggle() {
  const [pref, setPref] = useState<ThemePref>("system");

  useEffect(() => {
    const stored = (localStorage.getItem(STORAGE_KEY) as ThemePref | null) ?? "system";
    setPref(stored);
  }, []);

  useEffect(() => {
    applyTheme(pref);
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  function choose(next: ThemePref) {
    setPref(next);
    localStorage.setItem(STORAGE_KEY, next);
  }

  return (
    <div className="flex gap-2">
      {(["light", "dark", "system"] as ThemePref[]).map((p) => (
        <button
          key={p}
          className={pref === p ? "btn-primary capitalize" : "btn-secondary capitalize"}
          onClick={() => choose(p)}
        >
          {p}
        </button>
      ))}
    </div>
  );
}
