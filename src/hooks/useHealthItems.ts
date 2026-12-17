"use client";

import { useMemo } from 'react';
import { SYNC_KEYS } from '@/lib/sync-keys';
import { useStorageSubscription } from '@/hooks/useStorageSubscription';
import { toEntries, type HealthEntry } from '@/lib/health';
import type { MedicineItem, SupplementItem } from '@/types/health-system';

/** One shape for medicines, kit items and supplements, for display only. */
export type HealthItem = Partial<MedicineItem> & Partial<SupplementItem> & { id: string; itemName: string };

const EMPTY: HealthItem[] = [];

/** All Health items (Home, Medicine, Carry / Travel Kit, Supplements), tagged with their source. */
export function useHealthItems(): HealthEntry<HealthItem>[] {
  const home = useStorageSubscription<HealthItem[]>(SYNC_KEYS.HEALTH_FIRST_AID_HOME, EMPTY);
  const medicine = useStorageSubscription<HealthItem[]>(SYNC_KEYS.HEALTH_MEDICINE, EMPTY);
  const travel = useStorageSubscription<HealthItem[]>(SYNC_KEYS.HEALTH_TRAVEL_KIT, EMPTY);
  const supplements = useStorageSubscription<HealthItem[]>(SYNC_KEYS.HEALTH_SUPPLEMENTS, EMPTY);

  return useMemo(
    () => toEntries<HealthItem>({ home, medicine, travel, supplements }),
    [home, medicine, travel, supplements],
  );
}
