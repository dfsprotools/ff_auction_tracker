import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'R4 Showdown DFS Analyzer',
  description: 'PGA Tour Round 4 Showdown DFS analysis tool for DraftKings',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen">
        <nav className="border-b border-[#1e2130] bg-[#12141a]">
          <div className="max-w-[1400px] mx-auto px-4 flex items-center h-14">
            <a href="/" className="text-[#4ade80] font-bold text-lg tracking-tight mr-8">
              R4 SHOWDOWN
            </a>
            <div className="flex gap-6 text-sm">
              <a href="/" className="text-[#e2e8f0] hover:text-[#4ade80] transition-colors">
                Dashboard
              </a>
              <a href="/import" className="text-[#64748b] hover:text-[#4ade80] transition-colors">
                Import
              </a>
              <a href="/trends" className="text-[#64748b] hover:text-[#4ade80] transition-colors">
                Trends
              </a>
              <a href="/settings" className="text-[#64748b] hover:text-[#4ade80] transition-colors">
                Settings
              </a>
            </div>
            <div className="ml-auto text-xs text-[#64748b] font-mono">
              TheMish
            </div>
          </div>
        </nav>
        <main className="max-w-[1400px] mx-auto px-4 py-6">
          {children}
        </main>
      </body>
    </html>
  );
}
