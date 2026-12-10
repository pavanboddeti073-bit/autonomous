'use client';

import { AppShell } from '@/components/AppShell';
import { CommandCenterView } from '@/components/CommandCenterView';

export default function OfficialDashboardPage() {
  return (
    <AppShell>
      <CommandCenterView mode="official" />
    </AppShell>
  );
}
