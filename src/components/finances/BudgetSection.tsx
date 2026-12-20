"use client";

import React, { useState } from 'react';
import { setSyncedItem } from '@/lib/storage';
import { SYNC_KEYS } from '@/lib/sync-keys';
import { DEFAULT_SUBSCRIPTION_CAP } from '@/lib/money-score';
import { Modal } from '../ui/Modal';
import { DynamicForm } from '../ui/DynamicForm';
import { SectionTitle, Text } from '../ui/Text';
import { useStorageSubscription } from '@/hooks/useStorageSubscription';

interface BudgetData {
  monthlyBudget: number;
  subscriptionCap: number;
}

/**
 * Monthly budget and subscription cap used by the Money score.
 * Saved under its own key (finances_budget); never written into the emergency fund.
 * Nothing is seeded: until the owner saves values, the score falls back to the
 * emergency fund's monthly expenses.
 */
export function BudgetSection() {
  const data = useStorageSubscription<BudgetData | null>(SYNC_KEYS.FINANCES_BUDGET, null);
  const [isOpen, setIsOpen] = useState(false);
  const [temp, setTemp] = useState({ monthlyBudget: '', subscriptionCap: '' });

  const fmt = (n?: number) => (n && n > 0 ? `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : 'Not set');

  const open = () => {
    setTemp({
      monthlyBudget: data?.monthlyBudget ? String(data.monthlyBudget) : '',
      subscriptionCap: data?.subscriptionCap ? String(data.subscriptionCap) : '',
    });
    setIsOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const monthlyBudget = Math.max(0, parseFloat(temp.monthlyBudget) || 0);
    const subscriptionCap = Math.max(0, parseFloat(temp.subscriptionCap) || 0);
    setSyncedItem(SYNC_KEYS.FINANCES_BUDGET, JSON.stringify({ monthlyBudget, subscriptionCap }));
    setIsOpen(false);
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      <div className="flex items-center justify-between gap-4 px-1 md:px-2">
        <SectionTitle>Monthly Budget</SectionTitle>
        <button
          onClick={open}
          className="bg-zinc-50 border border-zinc-100/50 dark:bg-zinc-800/30 dark:border-zinc-800 uppercase px-4 sm:px-6 py-2.5 sm:py-3.5 rounded-2xl transition-all"
        >
          <Text variant="label" as="span">Edit</Text>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-zinc-900/60 rounded-2xl p-5 border border-l-4 border-zinc-100 dark:border-zinc-800 shadow-sm flex flex-col gap-1">
          <Text variant="label" as="span" className="uppercase">Living Budget / Month</Text>
          <Text variant="metric" as="span">{fmt(data?.monthlyBudget)}</Text>
        </div>
        <div className="bg-white dark:bg-zinc-900/60 rounded-2xl p-5 border border-l-4 border-zinc-100 dark:border-zinc-800 shadow-sm flex flex-col gap-1">
          <Text variant="label" as="span" className="uppercase">Subscription Cap / Month</Text>
          <Text variant="metric" as="span">
            {data?.subscriptionCap ? fmt(data.subscriptionCap) : `₹${DEFAULT_SUBSCRIPTION_CAP.toLocaleString('en-IN')} (default)`}
          </Text>
        </div>
      </div>

      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Monthly budget" onSubmit={save}>
        <DynamicForm
          sections={[{ id: 'budget', title: 'Budget', fields: [
            { name: 'monthlyBudget', label: 'Living budget per month (₹)', type: 'number', required: true },
            { name: 'subscriptionCap', label: 'Subscription cap per month (₹)', type: 'number' },
          ]}]}
          formData={temp}
          onChange={(n, v) => setTemp(p => ({ ...p, [n]: v }))}
        />
      </Modal>
    </div>
  );
}
