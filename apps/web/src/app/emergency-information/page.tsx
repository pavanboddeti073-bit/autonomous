import Link from 'next/link';

export default function EmergencyInformationPage() {
  return (
    <div className="min-h-screen bg-bg text-ink p-6 md:p-12">
      <div className="max-w-3xl mx-auto bg-panel rounded-2xl border border-borderc p-8 space-y-6">
        <Link href="/" className="text-sm text-primary font-medium hover:underline">← Back to Home</Link>
        <h1 className="text-3xl font-bold text-emergency">Emergency Information & Safety</h1>
        <div className="p-4 rounded-xl bg-emergency/10 border border-emergency/30 text-sm text-red-900 space-y-2">
          <p className="font-semibold">Immediate Danger Notice</p>
          <p>
            If you are in immediate life-threatening danger, contact your local official emergency services
            directly (e.g., 112 in India, 911 in the US, or your local disaster control room).
            ResQSwarm coordinates community and supply-chain assistance and does not replace emergency services.
          </p>
        </div>
        <div className="space-y-2 text-sm text-muted">
          <p><strong>Low Connectivity:</strong> If your internet drops, you can still draft an emergency report on this device. It will be clearly marked as <em>Waiting for connection</em> and uploaded automatically when connectivity returns.</p>
          <p><strong>Road Safety:</strong> Never drive through floodwaters. Road segments marked <em>UNKNOWN</em> have not been verified safe.</p>
        </div>
      </div>
    </div>
  );
}
