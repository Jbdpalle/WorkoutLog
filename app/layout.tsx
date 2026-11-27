import type { Metadata, Viewport } from "next";
import "./globals.css";
import { NavBar } from "@/components/NavBar";

export const metadata: Metadata = {
  title: "Fitness Dashboard",
  description: "Water, sleep, and workout tracker",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Fitness",
  },
  other: {
    // Next's appleWebApp.capable already emits the modern
    // "mobile-web-app-capable" tag; this legacy one is for older iOS.
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script
          // Runs before paint so the page never flashes the wrong theme.
          // Reads the same localStorage key the Settings page's theme
          // toggle writes to; "system" (or nothing stored yet) falls back
          // to the OS/browser preference.
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme")||"system";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var el=document.documentElement;el.classList.remove("dark","light");el.classList.add(d?"dark":"light");}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <NavBar />
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
