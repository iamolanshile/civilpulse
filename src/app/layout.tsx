import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CivicPulse AI — Verified feedback for Kwara's public services",
    template: "%s · CivicPulse AI",
  },
  description:
    "CivicPulse AI helps patients and Tax ID verified citizens report hospital care and public infrastructure in Kwara, with AI triage, evidence checks and public tracking.",
  applicationName: "CivicPulse AI",
  authors: [{ name: "CivicPulse AI" }],
  keywords: ["Kwara", "public services", "hospital feedback", "infrastructure", "civic technology", "AI"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#123f30",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skipLink">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
