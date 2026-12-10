import Link from 'next/link';

export default function HowItWorksPage() {
  const steps = [
    '1. Citizen or Village Officer submits an emergency report via text, voice (Telugu/Hindi/English), or offline PWA queue.',
    '2. Emergency Intake & Triage Agents structure the request and flag uncertainty.',
    '3. Supplier Discovery & Deterministic Resource Allocation compute exact shortages without exceeding confirmed stock.',
    '4. Risk-Aware Route Optimisation hard-rejects confirmed closed/flooded roads and warns on unknown segments.',
    '5. Authorized Official reviews and approves the plan before stock is reserved and a vehicle is dispatched.',
    '6. Real-time Socket.IO updates keep the requester, supplier, driver, and command center synchronized.',
  ];
  return (
    <div className="min-h-screen bg-bg text-ink p-6 md:p-12">
      <div className="max-w-3xl mx-auto bg-panel rounded-2xl border border-borderc p-8 space-y-6">
        <Link href="/" className="text-sm text-primary font-medium hover:underline">← Back to Home</Link>
        <h1 className="text-3xl font-bold">How ResQSwarm Works</h1>
        <ol className="space-y-3">
          {steps.map((s) => (
            <li key={s} className="p-4 rounded-xl bg-panel-alt border border-borderc text-sm font-medium">
              {s}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
