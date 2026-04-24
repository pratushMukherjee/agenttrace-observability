import './globals.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'AgentTrace',
  description: 'Observability + evals for LLM agents.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-trace-bg text-white">
        <header className="border-b border-white/10 px-6 py-4 flex items-center gap-6">
          <span className="text-lg font-semibold text-trace-accent">AgentTrace</span>
          <nav className="flex gap-4 text-sm text-trace-muted">
            <a href="/" className="hover:text-white">Dashboard</a>
            <a href="/traces" className="hover:text-white">Traces</a>
            <a href="/evals" className="hover:text-white">Evals</a>
            <a href="/experiments" className="hover:text-white">Experiments</a>
            <a href="/interventions" className="hover:text-white">Interventions</a>
          </nav>
        </header>
        <main className="px-6 py-6">{children}</main>
      </body>
    </html>
  );
}
