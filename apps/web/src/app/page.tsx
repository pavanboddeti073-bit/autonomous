import Link from 'next/link';
import { AlertTriangle, Bot, MapPin, ShieldCheck, Truck, Users } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-navy text-white flex flex-col">
      <header className="border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-xl">
            <span className="h-9 w-9 rounded-lg bg-emergency flex items-center justify-center font-black">
              R
            </span>
            <span>ResQSwarm</span>
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
            <Link href="/about" className="hover:text-white">About</Link>
            <Link href="/how-it-works" className="hover:text-white">How It Works</Link>
            <Link href="/emergency-information" className="hover:text-white">Emergency Info</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm font-medium text-slate-200 hover:text-white px-3 py-2">
              Sign In
            </Link>
            <Link
              href="/register"
              className="text-sm font-semibold bg-primary hover:bg-blue-600 text-white px-4 py-2 rounded-lg transition"
            >
              Join Network
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <span className="inline-block px-3 py-1 rounded-full bg-surface border border-white/10 text-xs font-semibold tracking-wide text-blue-300 uppercase">
              Emergency Management & Intelligent Logistics
            </span>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-tight">
              One Community. One Network. Faster Help. Smarter Response.
            </h1>
            <p className="text-lg text-slate-300 leading-relaxed">
              ResQSwarm connects affected families, community volunteers, local shops, regional suppliers,
              fleet drivers, and emergency coordinators on a single verified platform—powered by
              deterministic resource optimization, risk-aware routing, and an 11-agent LangGraph AI swarm.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                href="/emergency/report"
                className="inline-flex items-center gap-2 bg-emergency hover:bg-red-600 text-white font-semibold px-6 py-3.5 rounded-xl transition"
              >
                <AlertTriangle className="w-5 h-5" />
                Report Emergency
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 bg-surface hover:bg-slate-800 border border-white/15 text-white font-semibold px-6 py-3.5 rounded-xl transition"
              >
                Open Demo Workspace
              </Link>
            </div>
          </div>

          <div className="bg-surface border border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              End-to-End Coordinated Pipeline
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                { icon: Users, title: 'Community & Multilingual', desc: 'Voice & text reporting in Telugu, Hindi, and English with offline PWA queue.' },
                { icon: Bot, title: '11-Agent AI Swarm', desc: 'LangGraph orchestration with human-in-the-loop approval gates.' },
                { icon: Truck, title: 'Supplier & Fleet Sync', desc: 'Transactional stock reservations & deterministic allocation.' },
                { icon: MapPin, title: 'Risk-Aware Routing', desc: 'Hard-rejects closed/flooded roads & flags unknown segments.' },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.title} className="p-4 rounded-xl bg-navy/70 border border-white/5 space-y-2">
                    <Icon className="w-5 h-5 text-primary" />
                    <h3 className="font-semibold text-sm">{card.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{card.desc}</p>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-2 text-xs text-emerald-400 pt-2">
              <ShieldCheck className="w-4 h-4" />
              <span>Human verification required before supply reservations, dispatches, or alerts.</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
