import Link from 'next/link';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-bg text-ink p-6 md:p-12">
      <div className="max-w-3xl mx-auto bg-panel rounded-2xl border border-borderc p-8 space-y-6">
        <Link href="/" className="text-sm text-primary font-medium hover:underline">← Back to Home</Link>
        <h1 className="text-3xl font-bold">About ResQSwarm</h1>
        <p className="text-muted leading-relaxed">
          During floods, cyclones, earthquakes, and local emergencies, critical information about
          drinking water, food, medical kits, road closures, and available transport is scattered across
          disconnected channels. ResQSwarm unifies citizens, volunteers, local shops, regional suppliers,
          fleet drivers, and authorized emergency officials in one coordinated system.
        </p>
        <div className="p-4 rounded-xl bg-warning/10 border border-warning/30 text-sm text-warning">
          <strong>Safety & Transparency:</strong> AI agents provide recommendations and structured extraction only.
          Consequential supply reservations, vehicle dispatches, and official alerts always require human approval.
        </div>
      </div>
    </div>
  );
}
