'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type {
  EmergencyIncident,
  RoadCondition,
  RouteCandidate,
  Supplier,
  SupplierProduct,
  Vehicle,
  VolunteerProfile,
} from '@resqswarm/shared-types';

type SupplierWithProducts = Supplier & { products?: SupplierProduct[] };

type SelectedEntity =
  | { kind: 'incident'; data: EmergencyIncident }
  | { kind: 'supplier'; data: SupplierWithProducts }
  | { kind: 'vehicle'; data: Vehicle }
  | { kind: 'volunteer'; data: VolunteerProfile }
  | { kind: 'road'; data: RoadCondition }
  | null;

interface RiskMapProps {
  incidents?: EmergencyIncident[];
  suppliers?: SupplierWithProducts[];
  vehicles?: Vehicle[];
  volunteers?: VolunteerProfile[];
  roadConditions?: RoadCondition[];
  routes?: RouteCandidate[];
  heightClass?: string;
  onRefresh?: () => void;
}

const KHAMMAM_CENTER: [number, number] = [17.2473, 80.1514];

export function RiskMap({
  incidents = [],
  suppliers = [],
  vehicles = [],
  volunteers = [],
  roadConditions = [],
  routes = [],
  heightClass = 'h-[540px]',
  onRefresh,
}: RiskMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [filter, setFilter] = useState<'all' | 'incidents' | 'suppliers' | 'vehicles' | 'volunteers' | 'roads'>('all');
  const [searchText, setSearchText] = useState('');
  const [searchFeedback, setSearchFeedback] = useState('');
  const [selected, setSelected] = useState<SelectedEntity>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [locatingMsg, setLocatingMsg] = useState('');

  useEffect(() => {
    let mapInstance: import('leaflet').Map | null = null;
    let isMounted = true;

    async function init() {
      if (!containerRef.current) return;
      const L = (await import('leaflet')).default;
      if (!isMounted || !containerRef.current) return;

      if ((containerRef.current as unknown as { _leaflet_id?: number })._leaflet_id) {
        containerRef.current.innerHTML = '';
      }

      mapInstance = L.map(containerRef.current, { zoomControl: false }).setView(KHAMMAM_CENTER, 11);
      mapRef.current = mapInstance;

      // Standard OpenStreetMap tile URL (No API key required)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(mapInstance);

      const q = searchText.trim().toLowerCase();

      const makeGlowIcon = (color: string, pulse = false) =>
        L.divIcon({
          className: '',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
          html: `<div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
            ${
              pulse
                ? `<span class="marker-pulse" style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.45;"></span>`
                : ''
            }
            <span style="width:12px;height:12px;border-radius:9999px;background:${color};border:2px solid #F3F7FF;box-shadow:0 0 12px ${color};"></span>
          </div>`,
        });

      const validCoord = (lat?: number, lng?: number) =>
        typeof lat === 'number' && typeof lng === 'number' && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

      // Emergency Incidents
      if (filter === 'all' || filter === 'incidents') {
        incidents.forEach((inc) => {
          if (!inc.coordinates || !validCoord(inc.coordinates.lat, inc.coordinates.lng) || !mapInstance) return;
          if (q && !inc.title.toLowerCase().includes(q) && !inc.locationLabel.toLowerCase().includes(q)) return;

          if (inc.category === 'flood') {
            L.circle([inc.coordinates.lat, inc.coordinates.lng], {
              radius: 1500,
              color: '#FF465A',
              weight: 1.5,
              fillColor: '#FF465A',
              fillOpacity: 0.14,
            }).addTo(mapInstance);
          }

          L.marker([inc.coordinates.lat, inc.coordinates.lng], {
            icon: makeGlowIcon('#FF465A', true),
          })
            .on('click', () => setSelected({ kind: 'incident', data: inc }))
            .addTo(mapInstance);
        });
      }

      // Suppliers / Medical / Food / Water Shops
      if (filter === 'all' || filter === 'suppliers') {
        suppliers.forEach((sup) => {
          if (!sup.coordinates || !validCoord(sup.coordinates.lat, sup.coordinates.lng) || !mapInstance) return;
          if (q && !sup.businessName.toLowerCase().includes(q) && !sup.locationLabel.toLowerCase().includes(q)) return;
          L.marker([sup.coordinates.lat, sup.coordinates.lng], {
            icon: makeGlowIcon('#21C7F3', false),
          })
            .on('click', () => setSelected({ kind: 'supplier', data: sup }))
            .addTo(mapInstance);
        });
      }

      // Vehicles
      if (filter === 'all' || filter === 'vehicles') {
        vehicles.forEach((veh) => {
          if (!veh.currentLocation || !validCoord(veh.currentLocation.lat, veh.currentLocation.lng) || !mapInstance) return;
          if (q && !veh.registrationId.toLowerCase().includes(q)) return;
          L.marker([veh.currentLocation.lat, veh.currentLocation.lng], {
            icon: makeGlowIcon('#168BFF', true),
          })
            .on('click', () => setSelected({ kind: 'vehicle', data: veh }))
            .addTo(mapInstance);
        });
      }

      // Volunteers
      if (filter === 'all' || filter === 'volunteers') {
        volunteers.forEach((vol) => {
          if (!vol.coordinates || !validCoord(vol.coordinates.lat, vol.coordinates.lng) || !mapInstance) return;
          if (q && !vol.fullName.toLowerCase().includes(q) && !vol.serviceArea.toLowerCase().includes(q)) return;
          L.marker([vol.coordinates.lat, vol.coordinates.lng], {
            icon: makeGlowIcon('#21D6A0', false),
          })
            .on('click', () => setSelected({ kind: 'volunteer', data: vol }))
            .addTo(mapInstance);
        });
      }

      // Road Hazards / Closures
      if (filter === 'all' || filter === 'roads') {
        roadConditions.forEach((rc) => {
          if (!rc.coordinates || !validCoord(rc.coordinates.lat, rc.coordinates.lng) || !mapInstance) return;
          const color = rc.status === 'closed' ? '#FF465A' : '#FFB547';
          L.marker([rc.coordinates.lat, rc.coordinates.lng], {
            icon: makeGlowIcon(color, rc.status === 'closed'),
          })
            .on('click', () => setSelected({ kind: 'road', data: rc }))
            .addTo(mapInstance);
        });
      }

      // Delivery / Candidate Routes
      routes.forEach((r) => {
        if (!mapInstance || !r.waypoints.length) return;
        L.polyline(r.waypoints, {
          color: r.recommended ? '#21D6A0' : r.feasible ? '#168BFF' : '#FF465A',
          weight: r.recommended ? 4.5 : 3,
          dashArray: r.feasible ? '8 6' : '4 6',
          className: r.recommended ? 'animated-route-line' : '',
        })
          .bindPopup(
            `<strong>${r.name}</strong><br/>Distance: ${r.distanceKm} km | Est. Time: ${r.estimatedMinutes} min<br/>${
              r.rejectedReason || r.uncertaintyWarning || 'Feasible route'
            }`
          )
          .addTo(mapInstance);
      });
    }

    init();

    return () => {
      isMounted = false;
      if (mapInstance) {
        mapInstance.remove();
        mapRef.current = null;
      }
    };
  }, [incidents, suppliers, vehicles, volunteers, roadConditions, routes, filter, searchText]);

  const handleGeocodeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (!q || !mapRef.current) return;
    setSearchFeedback('Searching...');
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const results = (await resp.json()) as { lat: string; lon: string; display_name: string }[];
      if (results.length > 0) {
        const lat = Number(results[0].lat);
        const lng = Number(results[0].lon);
        mapRef.current.setView([lat, lng], 13);
        setSearchFeedback(`Centered: ${results[0].display_name.split(',')[0]}`);
      } else {
        setSearchFeedback('No matching place found');
      }
    } catch {
      setSearchFeedback('Filtered local markers');
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocatingMsg('Geolocation unavailable');
      return;
    }
    setLocatingMsg('Locating...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const L = (await import('leaflet')).default;
        const { latitude, longitude } = pos.coords;
        if (mapRef.current) {
          mapRef.current.setView([latitude, longitude], 13);
          L.circleMarker([latitude, longitude], {
            radius: 7,
            color: '#21C7F3',
            fillColor: '#168BFF',
            fillOpacity: 0.9,
          })
            .bindPopup('Your Current Location')
            .addTo(mapRef.current);
        }
        setLocatingMsg('');
      },
      () => setLocatingMsg('Permission denied')
    );
  };

  const toggleFullscreen = () => {
    if (!wrapperRef.current) return;
    if (!document.fullscreenElement) {
      wrapperRef.current.requestFullscreen?.().catch(() => undefined);
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
      setIsFullscreen(false);
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={`w-full ${isFullscreen ? 'h-[100dvh]' : heightClass} rounded-xl overflow-hidden border border-borderc bg-bg relative shadow-glow`}
    >
      {/* Top-left Search & Marker Filter Bar */}
      <div className="absolute top-2.5 left-2.5 z-[400] flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-1.5 max-w-[calc(100%-3.75rem)]">
        <form onSubmit={handleGeocodeSearch} className="relative flex items-center w-full sm:w-auto">
          <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setSearchFeedback('');
            }}
            placeholder="Search village, town, marker..."
            aria-label="Search locations and markers"
            className="pl-7 pr-2.5 py-1.5 bg-panel/95 backdrop-blur border border-borderc rounded-lg text-xs text-ink placeholder:text-muted focus:outline-none focus:border-primary w-full sm:w-48 md:w-56"
          />
        </form>
        <div className="flex gap-1 bg-panel/95 backdrop-blur border border-borderc rounded-lg p-1 overflow-x-auto max-w-full">
          {(['all', 'incidents', 'suppliers', 'vehicles', 'volunteers', 'roads'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize whitespace-nowrap transition ${
                filter === f ? 'bg-primary text-white' : 'text-muted hover:text-ink'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        {searchFeedback && (
          <span className="text-[11px] bg-panel/95 px-2 py-1 rounded border border-borderc text-cyan">
            {searchFeedback}
          </span>
        )}
      </div>

      {/* Top-right Map Controls */}
      <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => mapRef.current?.zoomIn()}
          className="p-2 bg-panel/95 border border-borderc hover:border-primary rounded-lg text-ink"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => mapRef.current?.zoomOut()}
          className="p-2 bg-panel/95 border border-borderc hover:border-primary rounded-lg text-ink"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Locate me"
          onClick={handleLocateMe}
          title="Locate Me"
          className="p-2 bg-panel/95 border border-borderc hover:border-primary rounded-lg text-cyan"
        >
          <Crosshair className="w-3.5 h-3.5" />
        </button>
        {onRefresh && (
          <button
            type="button"
            aria-label="Refresh map data"
            onClick={onRefresh}
            title="Refresh Map Data"
            className="p-2 bg-panel/95 border border-borderc hover:border-primary rounded-lg text-ink"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          aria-label="Toggle fullscreen"
          onClick={toggleFullscreen}
          className="p-2 bg-panel/95 border border-borderc hover:border-primary rounded-lg text-ink"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
        {locatingMsg && (
          <span className="text-[10px] bg-panel px-2 py-0.5 rounded border border-borderc text-cyan">
            {locatingMsg}
          </span>
        )}
      </div>

      {/* Bottom-left Legend */}
      <div className="hidden sm:flex absolute bottom-3 left-3 z-[400] bg-panel/95 backdrop-blur border border-borderc rounded-lg px-3 py-2 flex-wrap items-center gap-3 text-[11px] text-muted max-w-[calc(100%-22rem)]">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emergency shadow-glow-red" /> Emergency</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-cyan shadow-glow-cyan" /> Supplier / Shop</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-primary shadow-glow" /> Vehicle</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-success" /> Volunteer</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-warning" /> Road Hazard</span>
      </div>

      {/* Floating Marker Detail Card */}
      {selected && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:left-auto sm:bottom-3 sm:right-3 z-[400] sm:w-80 max-h-[55%] overflow-y-auto bg-panel/95 backdrop-blur border border-primary/50 rounded-xl p-3.5 sm:p-4 shadow-glow space-y-2 text-xs">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan">
              {selected.kind} details
            </span>
            <button
              type="button"
              aria-label="Close detail card"
              onClick={() => setSelected(null)}
              className="text-muted hover:text-ink"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {selected.kind === 'incident' && (
            <div className="space-y-1.5">
              <div className="font-bold text-sm text-ink">{selected.data.title}</div>
              <div className="text-muted">Affected Location: {selected.data.locationLabel}</div>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <div className="bg-panel-alt p-2 rounded border border-borderc">
                  <div className="text-[10px] text-muted">Incident Type</div>
                  <div className="font-semibold text-emergency uppercase">{selected.data.category}</div>
                </div>
                <div className="bg-panel-alt p-2 rounded border border-borderc">
                  <div className="text-[10px] text-muted">People Affected</div>
                  <div className="font-semibold text-ink">
                    {selected.data.status === 'verified' ? (selected.data.affectedPeopleCount ?? 'N/A') : 'Unverified'}
                  </div>
                </div>
              </div>
              <div className="text-muted">
                Requested: Water {selected.data.waterRequirementUnits ?? 0} • Food {selected.data.foodRequirementUnits ?? 0} • Med {selected.data.medicalRequirementUnits ?? 0}
              </div>
              <div className="flex justify-between text-[11px] pt-1 border-t border-borderc">
                <span className="text-warning uppercase font-semibold">
                  Priority: {selected.data.aiRecommendedUrgency ?? 'pending'}
                </span>
                <span className="text-success uppercase font-semibold">{selected.data.status}</span>
              </div>
              <div className="text-[10px] text-muted">
                Reported: {new Date(selected.data.createdAt).toLocaleString()}
              </div>
            </div>
          )}

          {selected.kind === 'supplier' && (
            <div className="space-y-1.5">
              <div className="font-bold text-sm text-ink">{selected.data.businessName}</div>
              <div className="text-muted">Address: {selected.data.locationLabel}</div>
              <div className="text-muted">Contact: In-App Verified Dispatch Channel</div>
              <div className="text-success font-semibold uppercase">Status: {selected.data.operatingStatus}</div>
              {selected.data.products && selected.data.products.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-borderc">
                  {selected.data.products.map((p, idx) => (
                    <div key={idx} className="flex justify-between text-[11px]">
                      <span className="text-muted truncate">{p.name}</span>
                      <span className="text-cyan font-semibold">{p.availableQuantity} {p.unit}</span>
                    </div>
                  ))}
                  <div className="text-[10px] text-muted pt-1">
                    Updated: {new Date(selected.data.products[0].updatedAt).toLocaleString()}
                  </div>
                </div>
              )}
            </div>
          )}

          {selected.kind === 'vehicle' && (
            <div className="space-y-1">
              <div className="font-bold text-sm text-ink">{selected.data.registrationId}</div>
              <div className="text-muted uppercase">Type: {selected.data.vehicleType} • Cap: {selected.data.capacityUnits} units</div>
              <div className="text-primary font-semibold uppercase">Status: {selected.data.status}</div>
              <div className="text-[11px] text-warning">
                {selected.data.locationSimulated ? 'Simulated position (DEMO DATA)' : 'Live GPS'}
              </div>
            </div>
          )}

          {selected.kind === 'volunteer' && (
            <div className="space-y-1">
              <div className="font-bold text-sm text-ink">{selected.data.fullName}</div>
              <div className="text-muted">Area: {selected.data.serviceArea}</div>
              <div className="text-success font-semibold">{selected.data.available ? 'Available' : 'Unavailable'}</div>
              <div className="text-[11px] text-muted">Skills: {selected.data.skills.join(', ')}</div>
            </div>
          )}

          {selected.kind === 'road' && (
            <div className="space-y-1">
              <div className="font-bold text-sm text-ink">{selected.data.segmentName}</div>
              <div className={`font-bold uppercase ${selected.data.status === 'closed' ? 'text-emergency' : 'text-warning'}`}>
                Status: {selected.data.status}
              </div>
              <div className="text-muted">Verified: {selected.data.verified ? 'Yes' : 'Unverified / Unknown'}</div>
            </div>
          )}
        </div>
      )}

      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
