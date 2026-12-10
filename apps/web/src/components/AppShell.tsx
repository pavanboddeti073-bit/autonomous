'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  Boxes,
  CloudRain,
  Compass,
  Cpu,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Truck,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/authStore';
import { useOfflineQueueStore } from '@/store/offlineQueueStore';
import { FloatingAiAssistant } from '@/components/FloatingAiAssistant';

interface NavSection {
  title: string;
  items: {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'COMMAND',
    items: [
      { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { href: '/official/dashboard', label: 'Live Operations', icon: Radio },
      { href: '/emergency/report', label: 'Report Emergency', icon: AlertTriangle },
      { href: '/official/incidents', label: 'Emergency Incidents', icon: ShieldCheck },
      { href: '/community', label: 'Community Network', icon: Users },
      { href: '/messages', label: 'Emergency Chat', icon: MessageSquare },
      { href: '/ai-assistant', label: 'AI Assistant', icon: Bot },
    ],
  },
  {
    title: 'INTELLIGENCE',
    items: [
      { href: '/map', label: 'Live Risk Map', icon: MapIcon },
      { href: '/map?layer=weather', label: 'Weather Monitoring', icon: CloudRain },
      { href: '/official/routes', label: 'Road Conditions', icon: GitBranch },
      { href: '/agent-center', label: 'AI Agent Center', icon: Cpu },
    ],
  },
  {
    title: 'LOGISTICS',
    items: [
      { href: '/official/suppliers', label: 'Suppliers', icon: Package },
      { href: '/supplier/inventory', label: 'Inventory', icon: Boxes },
      { href: '/official/resources', label: 'Resource Allocation', icon: Activity },
      { href: '/official/fleet', label: 'Vehicle Fleet', icon: Truck },
      { href: '/driver/dashboard', label: 'Delivery Tracking', icon: Compass },
    ],
  },
  {
    title: 'MANAGEMENT',
    items: [
      { href: '/volunteers', label: 'Volunteers', icon: Users },
      { href: '/official/analytics', label: 'Analytics', icon: BarChart3 },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const isOnline = useOfflineQueueStore((s) => s.isOnline);
  const drafts = useOfflineQueueStore((s) => s.drafts);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [clock, setClock] = useState('');

  const pendingCount = drafts.filter((d) => d.status !== 'uploaded_received').length;

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(
        now.toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes('water') || q.includes('suppl')) router.push('/official/suppliers');
    else if (q.includes('road') || q.includes('route')) router.push('/official/routes');
    else if (q.includes('agent') || q.includes('ai')) router.push('/agent-center');
    else if (q.includes('fleet') || q.includes('truck')) router.push('/official/fleet');
    else router.push('/map');
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="min-h-[100dvh] flex bg-bg text-ink overflow-x-hidden">
      {/* Left Geospatial Command Sidebar */}
      <aside
        aria-label="Command Center Navigation"
        className={`fixed inset-y-0 left-0 z-40 w-60 bg-sidebar border-r border-borderc flex flex-col transition-transform md:static md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-borderc shrink-0">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-cyan flex items-center justify-center text-white font-black shadow-glow">
              R
            </div>
            <div>
              <div className="font-bold text-sm tracking-wide text-ink leading-none">RESQSWARM</div>
              <div className="text-[10px] text-cyan tracking-widest uppercase mt-0.5">Geo Command</div>
            </div>
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="md:hidden p-1 text-muted hover:text-ink"
            onClick={() => setMobileOpen(false)}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-borderc">
          <Link
            href="/emergency/report"
            className="w-full flex items-center justify-center gap-2 bg-emergency/90 hover:bg-emergency text-white text-xs font-bold py-2 px-3 rounded-lg shadow-glow-red transition"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            REPORT EMERGENCY
          </Link>
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title} className="space-y-1">
              <div className="px-2.5 text-[10px] font-bold tracking-widest text-muted/80 uppercase">
                {section.title}
              </div>
              {section.items.map((item) => {
                const Icon = item.icon;
                const cleanHref = item.href.split('?')[0];
                const active =
                  pathname === cleanHref || (cleanHref !== '/' && pathname.startsWith(`${cleanHref}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      active
                        ? 'bg-primary/15 text-cyan border border-primary/40 shadow-glow'
                        : 'text-muted hover:bg-panel-alt hover:text-ink border border-transparent'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-cyan' : ''}`} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-borderc bg-panel/60 text-xs space-y-2 shrink-0">
          {user ? (
            <>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink truncate">{user.fullName}</span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-cyan uppercase tracking-wider">
                <span>{user.role.replace('_', ' ')}</span>
                <span className="text-success">● {user.verificationStatus}</span>
              </div>
              <div className="flex items-center gap-3 pt-1 border-t border-borderc/60">
                <Link href="/profile" className="text-primary hover:underline">
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="ml-auto flex items-center gap-1 text-muted hover:text-emergency"
                >
                  <LogOut className="w-3 h-3" />
                  Logout
                </button>
              </div>
            </>
          ) : (
            <div className="flex gap-2">
              <Link href="/login" className="flex-1 text-center py-1.5 bg-primary rounded text-white font-semibold">
                Sign In
              </Link>
              <Link href="/register" className="flex-1 text-center py-1.5 bg-panel-alt border border-borderc rounded text-ink font-semibold">
                Register
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="h-14 bg-sidebar/95 backdrop-blur border-b border-borderc px-4 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              className="md:hidden p-1.5 rounded-lg border border-borderc bg-panel text-ink"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="hidden lg:flex items-center gap-2">
              <span className="text-xs font-bold tracking-wider text-ink uppercase">
                Disaster Geospatial Command Center
              </span>
              <span className="text-borderc">|</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                <MapPin className="w-3 h-3 text-cyan" />
                {user?.locationLabel || 'Khammam Sector (DEMO)'}
              </span>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="hidden sm:flex items-center flex-1 max-w-xs">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search incidents, suppliers, roads..."
                aria-label="Global search"
                className="w-full pl-8 pr-3 py-1.5 bg-panel border border-borderc rounded-lg text-xs text-ink placeholder:text-muted focus:outline-none focus:border-primary"
              />
            </div>
          </form>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                isOnline
                  ? 'bg-success/10 border-success/30 text-success'
                  : 'bg-warning/10 border-warning/30 text-warning'
              }`}
            >
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {isOnline ? 'SYSTEM LIVE' : 'OFFLINE'}
              {pendingCount > 0 ? ` (${pendingCount})` : ''}
            </span>

            <span className="hidden xl:inline-block font-mono text-[11px] text-muted bg-panel px-2.5 py-1 rounded border border-borderc">
              {clock || 'SYNCING...'}
            </span>

            <Link
              href="/notifications"
              aria-label="Notification center"
              className="p-2 rounded-lg bg-panel border border-borderc hover:border-primary text-ink transition"
            >
              <Bell className="w-3.5 h-3.5 text-cyan" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-3 md:p-4 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
      <FloatingAiAssistant />
    </div>
  );
}
