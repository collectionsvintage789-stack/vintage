import React, { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Package, Plus, Receipt, Search } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { formatKsh } from '../data/products';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { Product, SaleRecord, SaleStatus } from '../types';

interface AttendantPortalProps {
  liveProducts: Product[];
  onBackToStore: () => void;
}

export const AttendantPortal: React.FC<AttendantPortalProps> = ({
  liveProducts,
  onBackToStore,
}) => {
  const { userAccount } = useAuth();
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [tab, setTab] = useState<'sales' | 'inventory'>('sales');
  const [searchQ, setSearchQ] = useState('');
  const [banner, setBanner] = useState<string | null>(null);

  // Quick In-Store Sale Form
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [prodId, setProdId] = useState('');
  const [qty, setQty] = useState('1');
  const [size, setSize] = useState('M');
  const [payment, setPayment] = useState('M-Pesa');

  useEffect(() => {
    if (!prodId && liveProducts.length > 0) {
      setProdId(liveProducts[0].id);
    }
  }, [liveProducts, prodId]);

  useEffect(() => {
    if (!userAccount || userAccount.role !== 'attendant' || !userAccount.attendantApproved) {
      return;
    }

    const q = query(collection(db, 'sales'), orderBy('createdAt', 'desc'), limit(80));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setSales(snap.docs.map((d) => d.data() as SaleRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sales')
    );

    return () => unsub();
  }, [userAccount]);

  const notify = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner((c) => (c === msg ? null : c)), 2800);
  };

  const handleUpdateStatus = async (sale: SaleRecord, status: SaleStatus) => {
    if (!userAccount) return;
    const path = `sales/${sale.id}`;
    try {
      await updateDoc(doc(db, 'sales', sale.id), {
        status,
        handledByUid: userAccount.uid,
        handledByName: userAccount.displayName,
        updatedAt: serverTimestamp(),
      });
      notify(`Order ${sale.orderRef} updated to ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAdjustStock = async (prod: Product, delta: number) => {
    const nextStock = Math.max(0, (prod.stock ?? 0) + delta);
    const path = `products/${prod.id}`;
    try {
      await updateDoc(doc(db, 'products', prod.id), {
        stock: nextStock,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleLogSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount) return;
    const prod = liveProducts.find((p) => p.id === prodId);
    if (!prod) return;

    const count = Math.max(1, Number(qty) || 1);
    const saleId = `sale-${Date.now()}`;
    const orderRef = `SV-${Math.floor(1000 + Math.random() * 9000)}`;
    const totalAmount = prod.price * count;

    try {
      await setDoc(doc(db, 'sales', saleId), {
        id: saleId,
        orderRef,
        customerUid: userAccount.uid,
        customerName: (custName.trim() || 'Walk-in Customer').slice(0, 120),
        customerPhone: custPhone.trim().slice(0, 40),
        deliveryLocation: 'In-Store Purchase',
        items: [
          {
            productId: prod.id,
            name: prod.name,
            colorName: prod.variants[0]?.colorName || 'Standard',
            size: size || prod.sizes[0] || 'M',
            quantity: count,
            unitPrice: prod.price,
          },
        ],
        totalAmount,
        source: 'in_store',
        status: 'paid',
        paymentMethod: payment,
        handledByUid: userAccount.uid,
        handledByName: userAccount.displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (typeof prod.stock === 'number') {
        await updateDoc(doc(db, 'products', prod.id), {
          stock: Math.max(0, prod.stock - count),
          updatedAt: serverTimestamp(),
        });
      }

      setCustName('');
      setCustPhone('');
      setQty('1');
      notify(`Logged sale ${orderRef} (${formatKsh(totalAmount)}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `sales/${saleId}`);
    }
  };

  const filteredProducts = liveProducts.filter((p) =>
    !searchQ.trim()
      ? true
      : p.name.toLowerCase().includes(searchQ.toLowerCase()) ||
        p.categoryLabel.toLowerCase().includes(searchQ.toLowerCase())
  );

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#E86C1C]">
            Recognized Shop Attendant · {userAccount?.displayName}
          </p>
          <h1 className="font-display font-bold text-2xl text-zinc-900 mt-0.5">
            Attendant Sales &amp; Stock Desk
          </h1>
        </div>

        <button
          type="button"
          onClick={onBackToStore}
          className="px-4 py-2.5 rounded-lg border border-zinc-300 bg-white hover:border-zinc-900 text-zinc-900 text-xs font-semibold cursor-pointer"
        >
          View Live Storefront
        </button>
      </div>

      {banner && (
        <div className="px-4 py-3 rounded-xl bg-zinc-900 text-white text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#25D366]" />
          <span>{banner}</span>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('sales')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'sales'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-700'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Orders &amp; Walk-In Sales</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('inventory')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'inventory'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-700'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Inventory Levels</span>
        </button>
      </div>

      {tab === 'sales' ? (
        <div className="space-y-6">
          <form
            onSubmit={handleLogSale}
            className="bg-white rounded-xl border border-zinc-200 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
          >
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1">Product</label>
              <select
                value={prodId}
                onChange={(e) => setProdId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm bg-white"
              >
                {liveProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatKsh(p.price)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Customer</label>
              <input
                type="text"
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder="Walk-in Customer"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Phone</label>
              <input
                type="tel"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder="07..."
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Qty &amp; Size</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-16 px-2 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums"
                />
                <input
                  type="text"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg border border-zinc-300 text-sm"
                />
              </div>
            </div>
            <div className="flex items-end gap-2">
              <select
                value={payment}
                onChange={(e) => setPayment(e.target.value)}
                className="px-2 py-2 rounded-lg border border-zinc-300 text-sm bg-white"
              >
                <option value="M-Pesa">M-Pesa</option>
                <option value="Cash">Cash</option>
              </select>
              <button
                type="submit"
                disabled={liveProducts.length === 0}
                className="flex-1 py-2.5 px-3 rounded-lg bg-[#E86C1C] hover:bg-[#d35e12] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Log Sale
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-zinc-200 p-5 overflow-x-auto">
            {sales.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 text-center">No active orders yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2 pr-3 font-semibold">Ref</th>
                    <th className="py-2 pr-3 font-semibold">Customer</th>
                    <th className="py-2 pr-3 font-semibold">Items</th>
                    <th className="py-2 pr-3 font-semibold">Total</th>
                    <th className="py-2 font-semibold">Fulfillment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {sales.map((s) => {
                    const isTerminal = s.status === 'delivered' || s.status === 'cancelled';
                    return (
                      <tr key={s.id}>
                        <td className="py-3 pr-3 font-semibold text-zinc-900 tabular-nums">
                          {s.orderRef}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-medium text-zinc-900">{s.customerName}</div>
                          <div className="text-[11px] text-zinc-500">{s.deliveryLocation || '—'}</div>
                        </td>
                        <td className="py-3 pr-3 text-zinc-600">
                          {s.items.map((it, i) => (
                            <div key={i}>
                              {it.quantity}x {it.name} ({it.size})
                            </div>
                          ))}
                        </td>
                        <td className="py-3 pr-3 font-semibold text-zinc-900 tabular-nums">
                          {formatKsh(s.totalAmount)}
                        </td>
                        <td className="py-3">
                          <select
                            disabled={isTerminal}
                            value={s.status}
                            onChange={(e) =>
                              handleUpdateStatus(s, e.target.value as SaleStatus)
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold capitalize disabled:opacity-60"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="paid">Paid</option>
                            <option value="dispatched">Dispatched</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Filter products..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-200 text-sm"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th className="py-2 pr-3 font-semibold">Product</th>
                  <th className="py-2 pr-3 font-semibold">Category</th>
                  <th className="py-2 pr-3 font-semibold">Price</th>
                  <th className="py-2 font-semibold">Stock Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-3 font-medium text-zinc-900">{p.name}</td>
                    <td className="py-3 pr-3 text-zinc-500">{p.categoryLabel}</td>
                    <td className="py-3 pr-3 font-semibold tabular-nums">
                      {formatKsh(p.price)}
                    </td>
                    <td className="py-3">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(p, -1)}
                          className="w-6 h-6 rounded border border-zinc-200 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="min-w-8 text-center font-bold tabular-nums">
                          {p.stock ?? 0}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(p, 1)}
                          className="w-6 h-6 rounded border border-zinc-200 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
