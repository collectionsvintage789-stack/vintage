import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, PackageCheck, User } from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { formatKsh } from '../data/products';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { SaleRecord } from '../types';

interface ClientPortalProps {
  onBackToStore: () => void;
}

export const ClientPortal: React.FC<ClientPortalProps> = ({ onBackToStore }) => {
  const { userAccount, updateOwnProfile } = useAuth();
  const [orders, setOrders] = useState<SaleRecord[]>([]);
  const [displayName, setDisplayName] = useState(userAccount?.displayName || '');
  const [phone, setPhone] = useState(userAccount?.phone || '');
  const [deliveryLocation, setDeliveryLocation] = useState(
    userAccount?.deliveryLocation || ''
  );
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (userAccount) {
      setDisplayName(userAccount.displayName || '');
      setPhone(userAccount.phone || '');
      setDeliveryLocation(userAccount.deliveryLocation || '');
    }
  }, [userAccount]);

  useEffect(() => {
    if (!userAccount?.uid) return;
    const uid = userAccount.uid;
    const q = query(
      collection(db, 'sales'),
      where('customerUid', '==', uid),
      limit(50)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as SaleRecord);
        list.sort((a, b) => {
          const at = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const bt = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return bt - at;
        });
        setOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sales')
    );

    return () => unsub();
  }, [userAccount?.uid]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateOwnProfile({ displayName, phone, deliveryLocation });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#E86C1C]">
            Client Account · {userAccount?.email}
          </p>
          <h1 className="font-display font-bold text-2xl text-zinc-900 mt-0.5">
            Welcome, {userAccount?.displayName}
          </h1>
          {userAccount?.requestedRole === 'attendant' && !userAccount.attendantApproved && (
            <p className="text-xs text-amber-700 mt-1 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Your Shop Attendant request is pending Shop Owner recognition.</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onBackToStore}
          className="px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-[#E86C1C] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          Back to Shopping
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-4 bg-white rounded-xl border border-zinc-200 p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[#E86C1C]" />
            <h2 className="font-display font-bold text-base text-zinc-900">
              Delivery Profile
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 0712 345 678"
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Default Delivery Location
            </label>
            <input
              type="text"
              value={deliveryLocation}
              onChange={(e) => setDeliveryLocation(e.target.value)}
              placeholder="e.g. Westlands, Nairobi"
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-[#E86C1C] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Save Delivery Details
          </button>

          {savedNotice && (
            <p className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              <span>Delivery details saved for WhatsApp checkout.</span>
            </p>
          )}
        </form>

        {/* Order History */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-4 h-4 text-[#E86C1C]" />
            <h2 className="font-display font-bold text-base text-zinc-900">
              My Orders ({orders.length})
            </h2>
          </div>

          {orders.length === 0 ? (
            <p className="text-sm text-zinc-500 py-8 text-center">
              You have not placed any orders while signed in yet. Orders sent via WhatsApp checkout will appear here automatically.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-xl border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-display font-bold text-sm text-zinc-900 tabular-nums">
                        {ord.orderRef}
                      </span>
                      <span className="text-xs font-semibold capitalize text-[#E86C1C]">
                        {ord.status}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-600">
                      {ord.items.map((it, idx) => (
                        <span key={idx}>
                          {idx > 0 ? ', ' : ''}
                          {it.quantity}x {it.name} ({it.size})
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="text-right tabular-nums shrink-0">
                    <div className="font-bold text-sm text-zinc-900">
                      {formatKsh(ord.totalAmount)}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {ord.deliveryLocation || 'WhatsApp Order'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
