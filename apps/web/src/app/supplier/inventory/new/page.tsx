'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

export default function NewSupplierProductPage() {
  const router = useRouter();
  const { token } = useAuthStore();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('water');
  const [availableQuantity, setAvailableQuantity] = useState('100');
  const [unit, setUnit] = useState('units');
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/suppliers/33333333-3333-3333-3333-333333333301/products', {
        method: 'POST',
        token,
        body: JSON.stringify({
          name,
          category,
          availableQuantity: Number(availableQuantity),
          unit,
        }),
      });
      router.push('/supplier/inventory');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add product');
    }
  }

  return (
    <AppShell>
      <div className="max-w-lg space-y-4">
        <h1 className="text-2xl font-bold">Add Inventory Product</h1>
        {error && <div className="p-3 rounded-lg bg-emergency/10 text-emergency text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="bg-panel p-6 rounded-xl border border-borderc space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Product Name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm">
                <option value="water">Water</option>
                <option value="food">Food</option>
                <option value="medical">Medical</option>
                <option value="essential_goods">Essential Goods</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Quantity</label>
              <input type="number" min={0} required value={availableQuantity} onChange={(e) => setAvailableQuantity(e.target.value)} className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Unit</label>
              <input required value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm" />
            </div>
          </div>
          <button type="submit" className="w-full py-2.5 bg-primary text-white rounded-lg font-semibold text-sm">
            Save Product
          </button>
        </form>
      </div>
    </AppShell>
  );
}
