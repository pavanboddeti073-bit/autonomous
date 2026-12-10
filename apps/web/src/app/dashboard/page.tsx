'use client';

import { AppShell } from '@/components/AppShell';
import { CommandCenterView } from '@/components/CommandCenterView';

export default function DashboardPage() {
  return (
    <AppShell>
      <CommandCenterView mode="citizen" />
    </AppShell>
  );
}
