import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Flash Loan Liquidation Bot | Instadapp Fluid",
  description: "Automated flash loan liquidation bot using Instadapp Fluid protocol on L2 chains",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0a0f1e] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
