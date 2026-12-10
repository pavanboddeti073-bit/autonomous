'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Mic, MicOff, Send, WifiOff } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { useOfflineQueueStore } from '@/store/offlineQueueStore';
import type { EmergencyCategory, EmergencyIncident } from '@resqswarm/shared-types';

export default function ReportEmergencyPage() {
  const router = useRouter();
  const { token } = useAuthStore();
  const { isOnline, drafts, addDraft, flushQueue } = useOfflineQueueStore();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<EmergencyCategory>('flood');
  const [language, setLanguage] = useState<'en' | 'te' | 'hi'>('en');
  const [locationLabel, setLocationLabel] = useState('');
  const [affectedPeopleCount, setAffectedPeopleCount] = useState('');
  const [waterRequired, setWaterRequired] = useState('');
  const [foodRequired, setFoodRequired] = useState('');
  const [medicalRequired, setMedicalRequired] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracyMeters?: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    const win = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  function captureGps() {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported by this browser. Please enter location manually.');
      return;
    }
    setGpsStatus('Requesting GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracyMeters: Math.round(pos.coords.accuracy),
        });
        setGpsStatus(`GPS captured (±${Math.round(pos.coords.accuracy)}m accuracy)`);
      },
      () => {
        setGpsStatus('GPS permission denied or unavailable. You can still submit using manual location.');
      }
    );
  }

  function startVoiceInput() {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const recognition = new SpeechRec();
    recognition.lang = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) {
        setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      title,
      description,
      originalLanguage: language,
      category,
      locationLabel,
      affectedPeopleCount: affectedPeopleCount ? Number(affectedPeopleCount) : undefined,
      waterRequirementUnits: waterRequired ? Number(waterRequired) : 0,
      foodRequirementUnits: foodRequired ? Number(foodRequired) : 0,
      medicalRequirementUnits: medicalRequired ? Number(medicalRequired) : 0,
      coordinates: coords ?? undefined,
      contactPreference: 'in_app',
    };

    if (!isOnline || !token) {
      addDraft(payload);
      setStatusMessage(
        !isOnline
          ? 'Offline: Report saved locally and marked "Waiting for connection". It will upload when connectivity returns.'
          : 'Saved locally as a draft. Sign in to upload to the server.'
      );
      return;
    }

    setSubmitting(true);
    setStatusMessage('');
    try {
      const created = await apiFetch<EmergencyIncident>('/incidents', {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      });
      router.push(`/emergency/${created.id}`);
    } catch (err) {
      addDraft(payload);
      setStatusMessage(
        `Upload failed (${err instanceof Error ? err.message : 'network error'}). Saved locally in offline queue.`
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-emergency">Report Emergency</h1>
          <p className="text-sm text-muted">
            Supports English, Telugu (తెలుగు), and Hindi (हिन्दी). GPS is optional.
          </p>
        </div>

        {statusMessage && (
          <div className="p-4 rounded-xl bg-warning/10 border border-warning/30 text-sm text-warning">
            {statusMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-panel rounded-2xl border border-borderc p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inc-lang" className="block text-sm font-medium mb-1">Language</label>
              <select
                id="inc-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'en' | 'te' | 'hi')}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              >
                <option value="en">English</option>
                <option value="te">Telugu (తెలుగు)</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </div>
            <div>
              <label htmlFor="inc-cat" className="block text-sm font-medium mb-1">Emergency Category</label>
              <select
                id="inc-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as EmergencyCategory)}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              >
                <option value="flood">Flood</option>
                <option value="cyclone">Cyclone</option>
                <option value="earthquake">Earthquake</option>
                <option value="fire">Fire</option>
                <option value="medical_emergency">Medical Emergency</option>
                <option value="food_shortage">Food Shortage</option>
                <option value="drinking_water_shortage">Drinking Water Shortage</option>
                <option value="road_blockage">Road Blockage</option>
                <option value="network_disruption">Network Disruption</option>
                <option value="missing_assistance">Missing Assistance</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="inc-title" className="block text-sm font-medium mb-1">Incident Title</label>
            <input
              id="inc-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Drinking water shortage in Village A"
              className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="inc-desc" className="text-sm font-medium">Description (Text or Voice)</label>
              {speechSupported ? (
                <button
                  type="button"
                  onClick={startVoiceInput}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <Mic className="w-3.5 h-3.5" />
                  {listening ? 'Listening...' : 'Voice Input'}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                  <MicOff className="w-3.5 h-3.5" /> Speech recognition not supported in this browser
                </span>
              )}
            </div>
            <textarea
              id="inc-desc"
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, how many people are affected, and what supplies are needed..."
              className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Affected People</label>
              <input
                type="number"
                min={0}
                value={affectedPeopleCount}
                onChange={(e) => setAffectedPeopleCount(e.target.value)}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Water (Units)</label>
              <input
                type="number"
                min={0}
                value={waterRequired}
                onChange={(e) => setWaterRequired(e.target.value)}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Food (Packets)</label>
              <input
                type="number"
                min={0}
                value={foodRequired}
                onChange={(e) => setFoodRequired(e.target.value)}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Medical Kits</label>
              <input
                type="number"
                min={0}
                value={medicalRequired}
                onChange={(e) => setMedicalRequired(e.target.value)}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="inc-loc" className="block text-sm font-medium">Location Name / Village</label>
            <div className="flex gap-2">
              <input
                id="inc-loc"
                required
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="e.g., Village A, Khammam District"
                className="flex-1 px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
              <button
                type="button"
                onClick={captureGps}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-xs font-semibold hover:bg-panel-alt"
              >
                <MapPin className="w-4 h-4 text-primary" /> Use GPS
              </button>
            </div>
            {gpsStatus && <p className="text-xs text-muted">{gpsStatus}</p>}
            {coords && (
              <p className="text-xs text-success">
                Coordinates: {coords.lat}, {coords.lng}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-emergency hover:bg-red-600 text-white font-semibold rounded-xl inline-flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting...' : isOnline ? 'Submit Emergency Report' : 'Save Offline Draft'}
          </button>
        </form>

        {drafts.length > 0 && (
          <div className="bg-panel rounded-xl border border-borderc p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm flex items-center gap-2">
                <WifiOff className="w-4 h-4 text-warning" /> Offline Report Queue ({drafts.length})
              </h2>
              {isOnline && token && (
                <button
                  type="button"
                  onClick={() => flushQueue(token)}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Retry Pending Uploads
                </button>
              )}
            </div>
            {drafts.map((d) => (
              <div key={d.localId} className="p-3 rounded-lg bg-panel-alt border border-borderc/60 flex items-center justify-between text-xs">
                <span className="font-medium">{String(d.payload.title || 'Untitled Draft')}</span>
                <span className="px-2 py-0.5 rounded bg-warning/15 text-warning font-semibold uppercase">
                  {d.status.replace(/_/g, ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
