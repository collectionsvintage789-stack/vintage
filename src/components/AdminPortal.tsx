import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  Edit3,
  FolderPlus,
  Layers,
  Minus,
  Package,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { CATEGORY_SECTIONS, PRODUCTS as STARTER_PRODUCTS, formatKsh } from '../data/products';
import { ADMIN_EMAIL, OperationType, db, emailToInviteId, handleFirestoreError } from '../lib/firebase';
import {
  AttendantInvite,
  CategoryRecord,
  Product,
  SaleRecord,
  SaleStatus,
  UserAccount,
} from '../types';

type AdminTab = 'dashboard' | 'categories' | 'products' | 'sales' | 'users';

interface AdminPortalProps {
  liveCategories: CategoryRecord[];
  liveProducts: Product[];
  onBackToStore: () => void;
}

const PRESET_IMAGES = [
  '/assets/aistudio/lace-bodysuit-brown-model_237e8b13.jpg',
  '/assets/aistudio/lace-bodysuit-wine-model_25d9d75b.jpg',
  '/assets/aistudio/red-shorts-white-tee-model_e236212f.jpg',
  '/assets/aistudio/lime-shorts-model-full_eae0098d.jpg',
  '/assets/aistudio/seamless-shaper-black-1_0a66b0fd.jpg',
  '/assets/aistudio/tank-astronaut-moon-black_a14b934e.jpg',
  '/assets/aistudio/cowl-neck-top-white-with-colour-rack_a5adfa8a.jpg',
  '/assets/aistudio/leopard-print-flare-pants_66d19fb3.jpg',
];

function slugifyId(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (cleaned || `item-${Date.now()}`).slice(0, 64);
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  liveCategories,
  liveProducts,
  onBackToStore,
}) => {
  const { userAccount } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [invites, setInvites] = useState<AttendantInvite[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Category Form State
  const [catLabel, setCatLabel] = useState('');
  const [catSort, setCatSort] = useState('1');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  // Product Form State
  const [productSearch, setProductSearch] = useState('');
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCatId, setPCatId] = useState('');
  const [pPrice, setPPrice] = useState('1500');
  const [pOrigPrice, setPOrigPrice] = useState('');
  const [pStock, setPStock] = useState('15');
  const [pLowStock, setPLowStock] = useState('4');
  const [pSku, setPSku] = useState('');
  const [pSizes, setPSizes] = useState('S, M, L, XL');
  const [pColorName, setPColorName] = useState('Black');
  const [pColorHex, setPColorHex] = useState('#18181B');
  const [pImage, setPImage] = useState(PRESET_IMAGES[0]);
  const [pDesc, setPDesc] = useState('');
  const [pFabric, setPFabric] = useState('Cotton / Elastane blend');

  // Sales Form State
  const [saleFilter, setSaleFilter] = useState<'all' | SaleStatus>('all');
  const [showNewSale, setShowNewSale] = useState(false);
  const [saleCustName, setSaleCustName] = useState('');
  const [saleCustPhone, setSaleCustPhone] = useState('');
  const [saleProductId, setSaleProductId] = useState('');
  const [saleQty, setSaleQty] = useState('1');
  const [saleSize, setSaleSize] = useState('M');
  const [salePayment, setSalePayment] = useState('M-Pesa');
  const [saleNotes, setSaleNotes] = useState('');

  // Staff / Attendant Invite State
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [userSearch, setUserSearch] = useState('');

  const notify = (msg: string) => {
    setActionBanner(msg);
    setTimeout(() => setActionBanner((curr) => (curr === msg ? null : curr)), 3000);
  };

  useEffect(() => {
    if (!userAccount || userAccount.role !== 'admin') return;

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snap) => {
        setUsers(snap.docs.map((d) => d.data() as UserAccount));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const unsubInvites = onSnapshot(
      query(collection(db, 'attendant_invites'), limit(50)),
      (snap) => {
        setInvites(snap.docs.map((d) => d.data() as AttendantInvite));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'attendant_invites')
    );

    const unsubSales = onSnapshot(
      query(collection(db, 'sales'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setSales(snap.docs.map((d) => d.data() as SaleRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sales')
    );

    return () => {
      unsubUsers();
      unsubInvites();
      unsubSales();
    };
  }, [userAccount]);

  const effectiveCategories = useMemo(() => {
    if (liveCategories.length > 0) return liveCategories;
    return CATEGORY_SECTIONS.map((c, idx) => ({
      id: c.id,
      label: c.title,
      sortOrder: idx + 1,
      active: true,
    }));
  }, [liveCategories]);

  useEffect(() => {
    if (!pCatId && effectiveCategories.length > 0) {
      setPCatId(effectiveCategories[0].id);
    }
  }, [effectiveCategories, pCatId]);

  useEffect(() => {
    if (!saleProductId && liveProducts.length > 0) {
      setSaleProductId(liveProducts[0].id);
    }
  }, [liveProducts, saleProductId]);

  // Dashboard Metrics
  const dashboardStats = useMemo(() => {
    const validSales = sales.filter((s) => s.status !== 'cancelled');
    const revenue = validSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
    const pendingOrders = sales.filter((s) => s.status === 'pending').length;
    const lowStockProducts = liveProducts.filter(
      (p) => (p.stock ?? 0) <= (p.lowStockThreshold ?? 4)
    );
    const totalUnits = liveProducts.reduce((sum, p) => sum + (p.stock ?? 0), 0);
    const pendingAttendants = users.filter(
      (u) => u.requestedRole === 'attendant' && !u.attendantApproved
    );
    const clientsCount = users.filter((u) => u.role === 'client').length;
    const attendantsCount = users.filter(
      (u) => u.role === 'attendant' && u.attendantApproved
    ).length;

    return {
      revenue,
      totalSales: sales.length,
      pendingOrders,
      lowStockProducts,
      totalUnits,
      pendingAttendants,
      clientsCount,
      attendantsCount,
    };
  }, [sales, liveProducts, users]);

  // One-click import of starter catalog into Firestore
  const handleSeedStarterCatalog = async () => {
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      CATEGORY_SECTIONS.forEach((sec, idx) => {
        const catRef = doc(db, 'categories', sec.id);
        batch.set(catRef, {
          id: sec.id,
          label: sec.title,
          sortOrder: idx + 1,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      STARTER_PRODUCTS.forEach((prod, idx) => {
        const prodRef = doc(db, 'products', prod.id);
        batch.set(prodRef, {
          id: prod.id,
          name: prod.name.slice(0, 160),
          categoryId: prod.categoryId,
          categoryLabel: prod.categoryLabel.slice(0, 80),
          price: prod.price,
          ...(prod.originalPrice ? { originalPrice: prod.originalPrice } : {}),
          stock: 18,
          lowStockThreshold: 4,
          sku: `SV-${String(idx + 101)}`,
          description: prod.description.slice(0, 1000),
          fabricCare: prod.fabricCare.slice(0, 300),
          sizes: prod.sizes.slice(0, 10),
          variants: prod.variants.slice(0, 12),
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
      notify('Imported 5 categories and 22 starter products into Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    } finally {
      setSeeding(false);
    }
  };

  // Category CRUD
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = catLabel.trim().slice(0, 80);
    if (!cleanLabel) return;
    const sortNum = Math.max(0, Math.min(1000, Number(catSort) || 1));

    if (editingCatId) {
      const path = `categories/${editingCatId}`;
      try {
        await updateDoc(doc(db, 'categories', editingCatId), {
          label: cleanLabel,
          sortOrder: sortNum,
          updatedAt: serverTimestamp(),
        });
        setEditingCatId(null);
        setCatLabel('');
        notify(`Updated category "${cleanLabel}".`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      return;
    }

    const id = slugifyId(cleanLabel);
    const path = `categories/${id}`;
    try {
      await setDoc(doc(db, 'categories', id), {
        id,
        label: cleanLabel,
        sortOrder: sortNum,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCatLabel('');
      notify(`Added category "${cleanLabel}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleToggleCategoryActive = async (cat: CategoryRecord) => {
    const path = `categories/${cat.id}`;
    try {
      await updateDoc(doc(db, 'categories', cat.id), {
        active: !cat.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    const path = `categories/${catId}`;
    try {
      await deleteDoc(doc(db, 'categories', catId));
      notify('Category deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Product CRUD & Inventory
  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPPrice('1500');
    setPOrigPrice('');
    setPStock('15');
    setPLowStock('4');
    setPSku('');
    setPSizes('S, M, L, XL');
    setPColorName('Black');
    setPColorHex('#18181B');
    setPImage(PRESET_IMAGES[0]);
    setPDesc('');
    setPFabric('Cotton / Elastane blend');
    setShowProductForm(false);
  };

  const startEditProduct = (prod: Product) => {
    setEditingProductId(prod.id);
    setPName(prod.name);
    setPCatId(prod.categoryId);
    setPPrice(String(prod.price));
    setPOrigPrice(prod.originalPrice ? String(prod.originalPrice) : '');
    setPStock(String(prod.stock ?? 15));
    setPLowStock(String(prod.lowStockThreshold ?? 4));
    setPSku(prod.sku || '');
    setPSizes(prod.sizes.join(', '));
    setPColorName(prod.variants[0]?.colorName || 'Default');
    setPColorHex(prod.variants[0]?.colorHex || '#18181B');
    setPImage(prod.variants[0]?.image || PRESET_IMAGES[0]);
    setPDesc(prod.description);
    setPFabric(prod.fabricCare);
    setShowProductForm(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = pName.trim().slice(0, 160);
    const chosenCat = effectiveCategories.find((c) => c.id === pCatId) || effectiveCategories[0];
    if (!cleanName || !chosenCat) return;

    const priceNum = Math.max(1, Number(pPrice) || 1000);
    const origNum = Number(pOrigPrice);
    const stockNum = Math.max(0, Number(pStock) || 0);
    const lowNum = Math.max(0, Number(pLowStock) || 4);
    const parsedSizes = pSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const sizes = parsedSizes.length > 0 ? parsedSizes : ['Free Size'];

    const existingProd = editingProductId
      ? liveProducts.find((p) => p.id === editingProductId)
      : null;

    const variant0 = {
      id: slugifyId(pColorName || 'default'),
      colorName: pColorName.trim().slice(0, 40) || 'Default',
      colorHex: pColorHex || '#18181B',
      image: pImage.trim() || PRESET_IMAGES[0],
      gallery: [pImage.trim() || PRESET_IMAGES[0]],
    };

    const variants = existingProd && existingProd.variants.length > 1
      ? [variant0, ...existingProd.variants.slice(1)]
      : [variant0];

    const id = editingProductId || `${slugifyId(cleanName)}-${Date.now().toString(36)}`;
    const path = `products/${id}`;

    const payload = {
      id,
      name: cleanName,
      categoryId: chosenCat.id,
      categoryLabel: chosenCat.label.slice(0, 80),
      price: priceNum,
      ...(origNum > priceNum ? { originalPrice: origNum } : {}),
      stock: stockNum,
      lowStockThreshold: lowNum,
      ...(pSku.trim() ? { sku: pSku.trim().slice(0, 64) } : {}),
      description: pDesc.trim().slice(0, 1000) || `${cleanName} from Seasons Vintage.`,
      fabricCare: pFabric.trim().slice(0, 300) || 'Cold wash gentle cycle',
      sizes,
      variants: variants.slice(0, 12),
      active: true,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingProductId) {
        await updateDoc(doc(db, 'products', id), payload);
        notify(`Updated "${cleanName}".`);
      } else {
        await setDoc(doc(db, 'products', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        notify(`Added "${cleanName}" to catalog.`);
      }
      resetProductForm();
    } catch (err) {
      handleFirestoreError(err, editingProductId ? OperationType.UPDATE : OperationType.CREATE, path);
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

  const handleDeleteProduct = async (prodId: string) => {
    const path = `products/${prodId}`;
    try {
      await deleteDoc(doc(db, 'products', prodId));
      notify('Product removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Sales Management
  const handleCreateManualSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = liveProducts.find((p) => p.id === saleProductId);
    if (!prod || !userAccount) return;

    const qty = Math.max(1, Number(saleQty) || 1);
    const saleId = `sale-${Date.now()}`;
    const orderRef = `SV-${Math.floor(1000 + Math.random() * 9000)}`;
    const totalAmount = prod.price * qty;

    const path = `sales/${saleId}`;
    try {
      await setDoc(doc(db, 'sales', saleId), {
        id: saleId,
        orderRef,
        customerUid: userAccount.uid,
        customerName: (saleCustName.trim() || 'Walk-in Customer').slice(0, 120),
        customerPhone: saleCustPhone.trim().slice(0, 40),
        deliveryLocation: 'In-Store Purchase',
        items: [
          {
            productId: prod.id,
            name: prod.name,
            colorName: prod.variants[0]?.colorName || 'Standard',
            size: saleSize || prod.sizes[0] || 'M',
            quantity: qty,
            unitPrice: prod.price,
          },
        ],
        totalAmount,
        source: 'in_store',
        status: 'paid',
        paymentMethod: salePayment,
        notes: saleNotes.trim().slice(0, 500),
        handledByUid: userAccount.uid,
        handledByName: userAccount.displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Deduct inventory if product exists in Firestore
      if (typeof prod.stock === 'number') {
        await updateDoc(doc(db, 'products', prod.id), {
          stock: Math.max(0, prod.stock - qty),
          updatedAt: serverTimestamp(),
        });
      }

      setSaleCustName('');
      setSaleCustPhone('');
      setSaleQty('1');
      setSaleNotes('');
      setShowNewSale(false);
      notify(`Logged in-store sale ${orderRef} (${formatKsh(totalAmount)}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdateSaleStatus = async (sale: SaleRecord, status: SaleStatus) => {
    if (!userAccount) return;
    const path = `sales/${sale.id}`;
    try {
      await updateDoc(doc(db, 'sales', sale.id), {
        status,
        handledByUid: userAccount.uid,
        handledByName: userAccount.displayName,
        updatedAt: serverTimestamp(),
      });
      notify(`Order ${sale.orderRef} marked ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteSale = async (saleId: string) => {
    const path = `sales/${saleId}`;
    try {
      await deleteDoc(doc(db, 'sales', saleId));
      notify('Sale record removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Staff (Attendant) & Client Management
  const handleRecognizeAttendant = async (user: UserAccount) => {
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        role: 'attendant',
        attendantApproved: true,
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      notify(`${user.displayName} is now recognized as a Shop Attendant.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDemoteToClient = async (user: UserAccount) => {
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        role: 'client',
        attendantApproved: false,
        updatedAt: serverTimestamp(),
      });

      const invId = emailToInviteId(user.email);
      const matchingInvite = invites.find((i) => i.id === invId && i.active);
      if (matchingInvite) {
        await updateDoc(doc(db, 'attendant_invites', invId), {
          active: false,
          name: matchingInvite.name,
        });
      }

      notify(`${user.displayName} moved to Client role.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleToggleUserStatus = async (user: UserAccount) => {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      notify(`${user.displayName} is now ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount || !inviteEmail.trim() || !inviteName.trim()) return;
    const cleanEmail = inviteEmail.trim().toLowerCase().slice(0, 254);
    const cleanName = inviteName.trim().slice(0, 120);

    if (cleanEmail === ADMIN_EMAIL.toLowerCase()) {
      notify('The shop owner email already has full Admin access.');
      return;
    }

    const id = emailToInviteId(cleanEmail);
    const path = `attendant_invites/${id}`;
    const existingInvite = invites.find((inv) => inv.id === id);

    try {
      if (existingInvite) {
        await updateDoc(doc(db, 'attendant_invites', id), {
          active: true,
          name: cleanName,
        });
      } else {
        await setDoc(doc(db, 'attendant_invites', id), {
          id,
          email: cleanEmail,
          name: cleanName,
          active: true,
          createdByUid: userAccount.uid,
          createdAt: serverTimestamp(),
        });
      }

      // If this attendant already signed up as a user, recognize them immediately
      const existingMatch = users.find(
        (u) => u.email.toLowerCase() === cleanEmail && u.role !== 'admin'
      );
      if (existingMatch) {
        await updateDoc(doc(db, 'users', existingMatch.uid), {
          role: 'attendant',
          attendantApproved: true,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      }

      setInviteName('');
      setInviteEmail('');
      notify(`Added Shop Attendant account for ${cleanEmail}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    const path = `attendant_invites/${inviteId}`;
    try {
      await deleteDoc(doc(db, 'attendant_invites', inviteId));
      notify('Attendant access entry removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return liveProducts;
    return liveProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q)
    );
  }, [liveProducts, productSearch]);

  const filteredSales = useMemo(() => {
    if (saleFilter === 'all') return sales;
    return sales.filter((s) => s.status === saleFilter);
  }, [sales, saleFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users
      .filter((u) => u.role !== 'admin')
      .filter(
        (u) =>
          !q ||
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone || '').includes(q)
      );
  }, [users, userSearch]);

  const invitedEmails = new Set(invites.filter((i) => i.active).map((i) => i.email.toLowerCase()));

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Admin Top Header */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-zinc-900">
            Seasons Vintage Admin Portal
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {liveProducts.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedStarterCatalog}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E86C1C] hover:bg-[#d35e12] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>
                {seeding ? 'Importing...' : 'Load Starter Catalog (22 Products)'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToStore}
            className="px-4 py-2.5 rounded-lg border border-zinc-300 bg-white hover:border-zinc-900 text-zinc-900 text-xs font-semibold transition-colors cursor-pointer"
          >
            View Live Storefront
          </button>
        </div>
      </div>

      {actionBanner && (
        <div className="px-4 py-3 rounded-xl bg-zinc-900 text-white text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#25D366] shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
            { id: 'categories', label: 'Categories', icon: Layers },
            { id: 'products', label: 'Products & Inventory', icon: Package },
            { id: 'sales', label: 'Sales & Orders', icon: Receipt },
            { id: 'users', label: 'Staff & Clients', icon: Users },
          ] as { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white text-zinc-700 border border-zinc-200 hover:border-zinc-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.id === 'users' && dashboardStats.pendingAttendants.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#E86C1C] text-white text-[10px] tabular-nums">
                  {dashboardStats.pendingAttendants.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 1. DASHBOARD VIEW */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-zinc-200 p-5">
              <p className="text-xs font-medium text-zinc-500">Total Sales Revenue</p>
              <p className="font-display font-bold text-2xl text-zinc-900 mt-1 tabular-nums">
                {formatKsh(dashboardStats.revenue)}
              </p>
              <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                Across {dashboardStats.totalSales} recorded orders
              </p>
            </div>

            <div className="bg-white rounded-xl border border-zinc-200 p-5">
              <p className="text-xs font-medium text-zinc-500">Orders Pending Action</p>
              <p className="font-display font-bold text-2xl text-zinc-900 mt-1 tabular-nums">
                {dashboardStats.pendingOrders}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Awaiting confirmation or dispatch</p>
            </div>

            <div className="bg-white rounded-xl border border-zinc-200 p-5">
              <p className="text-xs font-medium text-zinc-500">Inventory Stock</p>
              <p className="font-display font-bold text-2xl text-zinc-900 mt-1 tabular-nums">
                {dashboardStats.totalUnits} units
              </p>
              <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                {liveProducts.length} DB products · {dashboardStats.lowStockProducts.length} low stock
              </p>
            </div>

            <div className="bg-white rounded-xl border border-zinc-200 p-5 flex flex-col justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-zinc-500">Accounts &amp; Staff</p>
                <p className="font-display font-bold text-2xl text-zinc-900 mt-1 tabular-nums">
                  {dashboardStats.attendantsCount} attendants · {dashboardStats.clientsCount} clients
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className="text-left text-xs font-semibold text-[#E86C1C] hover:underline cursor-pointer"
              >
                + Add Shop Attendant Account →
              </button>
            </div>
          </div>

          {/* Alerts + Recent Sales Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-zinc-900">
                  Recent Orders &amp; Sales
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('sales')}
                  className="text-xs font-semibold text-[#E86C1C] hover:underline cursor-pointer"
                >
                  Manage All →
                </button>
              </div>

              {sales.length === 0 ? (
                <p className="text-sm text-zinc-500 py-6 text-center">
                  No sales recorded yet. Orders placed via WhatsApp by signed-in clients or logged manually appear here.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500">
                        <th className="py-2 pr-3 font-semibold">Ref</th>
                        <th className="py-2 pr-3 font-semibold">Customer</th>
                        <th className="py-2 pr-3 font-semibold">Source</th>
                        <th className="py-2 pr-3 font-semibold">Total</th>
                        <th className="py-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {sales.slice(0, 6).map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 pr-3 font-semibold text-zinc-900 tabular-nums">
                            {s.orderRef}
                          </td>
                          <td className="py-2.5 pr-3 text-zinc-700">{s.customerName}</td>
                          <td className="py-2.5 pr-3 text-zinc-500 capitalize">
                            {s.source.replace('_', ' ')}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-zinc-900 tabular-nums">
                            {formatKsh(s.totalAmount)}
                          </td>
                          <td className="py-2.5 capitalize font-medium text-zinc-700">
                            {s.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-zinc-900">
                  Low Stock &amp; Staff Queue
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('products')}
                  className="text-xs font-semibold text-[#E86C1C] hover:underline cursor-pointer"
                >
                  Inventory →
                </button>
              </div>

              {dashboardStats.pendingAttendants.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    <span>
                      {dashboardStats.pendingAttendants.length} Attendant Request(s) Pending
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="text-xs font-semibold text-[#E86C1C] hover:underline cursor-pointer"
                  >
                    Review &amp; Recognize Shop Attendants →
                  </button>
                </div>
              )}

              {liveProducts.length === 0 ? (
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 space-y-2">
                  <p>
                    Your Firestore catalog is currently empty (the storefront displays built-in starter items until you import or add products).
                  </p>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedStarterCatalog}
                    className="px-3.5 py-2 rounded-lg bg-zinc-900 text-white font-semibold cursor-pointer"
                  >
                    {seeding ? 'Importing...' : 'Import Starter Catalog Now'}
                  </button>
                </div>
              ) : dashboardStats.lowStockProducts.length === 0 ? (
                <p className="text-sm text-zinc-500 py-4">
                  All {liveProducts.length} products are well stocked above their threshold.
                </p>
              ) : (
                <ul className="divide-y divide-zinc-100 text-xs">
                  {dashboardStats.lowStockProducts.slice(0, 6).map((p) => (
                    <li key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-zinc-800 font-medium truncate">{p.name}</span>
                      <span className="inline-flex items-center gap-1 text-red-600 font-semibold tabular-nums shrink-0">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {p.stock ?? 0} left
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. CATEGORIES VIEW */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveCategory}
            className="lg:col-span-4 bg-white rounded-xl border border-zinc-200 p-5 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-[#E86C1C]" />
              <h2 className="font-display font-bold text-base text-zinc-900">
                {editingCatId ? 'Edit Category' : 'Add New Category'}
              </h2>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Category Name
              </label>
              <input
                type="text"
                required
                value={catLabel}
                onChange={(e) => setCatLabel(e.target.value)}
                placeholder="e.g. Denim Jackets"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Display Order
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={catSort}
                onChange={(e) => setCatSort(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-[#E86C1C] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {editingCatId ? 'Save Changes' : 'Create Category'}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatLabel('');
                  }}
                  className="py-2.5 px-4 rounded-lg border border-zinc-300 text-xs font-semibold text-zinc-700 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-8 bg-white rounded-xl border border-zinc-200 p-5">
            <h2 className="font-display font-bold text-base text-zinc-900 mb-4">
              Storefront Categories ({liveCategories.length})
            </h2>

            {liveCategories.length === 0 ? (
              <div className="py-8 text-center text-sm text-zinc-500 space-y-3">
                <p>No custom categories saved in Firestore yet.</p>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedStarterCatalog}
                  className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold cursor-pointer"
                >
                  Import Starter Categories &amp; Products
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2 pr-3 font-semibold">Order</th>
                      <th className="py-2 pr-3 font-semibold">Category Name</th>
                      <th className="py-2 pr-3 font-semibold">ID</th>
                      <th className="py-2 pr-3 font-semibold">Visibility</th>
                      <th className="py-2 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {liveCategories.map((cat) => (
                      <tr key={cat.id}>
                        <td className="py-3 pr-3 tabular-nums text-zinc-600">
                          {cat.sortOrder}
                        </td>
                        <td className="py-3 pr-3 font-semibold text-zinc-900">{cat.label}</td>
                        <td className="py-3 pr-3 font-mono text-zinc-500">{cat.id}</td>
                        <td className="py-3 pr-3">
                          <button
                            type="button"
                            onClick={() => handleToggleCategoryActive(cat)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              cat.active
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-zinc-100 text-zinc-500'
                            }`}
                          >
                            {cat.active ? 'Active' : 'Hidden'}
                          </button>
                        </td>
                        <td className="py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setCatLabel(cat.label);
                              setCatSort(String(cat.sortOrder));
                            }}
                            aria-label={`Edit ${cat.label}`}
                            className="p-1.5 text-zinc-500 hover:text-zinc-900 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id)}
                            aria-label={`Delete ${cat.label}`}
                            className="p-1.5 text-zinc-500 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. PRODUCTS & INVENTORY VIEW */}
      {activeTab === 'products' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-zinc-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search products by name, category, or SKU..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                resetProductForm();
                setShowProductForm((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E86C1C] hover:bg-[#d35e12] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{showProductForm ? 'Close Product Form' : 'Add New Product'}</span>
            </button>
          </div>

          {showProductForm && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-white rounded-xl border border-zinc-200 p-6 space-y-4"
            >
              <h3 className="font-display font-bold text-base text-zinc-900">
                {editingProductId ? 'Edit Product' : 'Create Product'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="e.g. Tailored High-Waist Shorts — Emerald"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={pCatId}
                    onChange={(e) => setPCatId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm bg-white"
                  >
                    {effectiveCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    placeholder="SV-201"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Selling Price (KSh) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Original Price (Optional KSh)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pOrigPrice}
                    onChange={(e) => setPOrigPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Low-Stock Alert Level
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pLowStock}
                    onChange={(e) => setPLowStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Sizes (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={pSizes}
                    onChange={(e) => setPSizes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Color Name
                  </label>
                  <input
                    type="text"
                    value={pColorName}
                    onChange={(e) => setPColorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Color Swatch Hex
                  </label>
                  <input
                    type="color"
                    value={pColorHex}
                    onChange={(e) => setPColorHex(e.target.value)}
                    className="w-full h-9 px-1 py-1 rounded-lg border border-zinc-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Image Path or URL
                  </label>
                  <input
                    type="text"
                    value={pImage}
                    onChange={(e) => setPImage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Or quick-pick an existing store photo:
                </span>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {PRESET_IMAGES.map((imgUrl) => (
                    <button
                      key={imgUrl}
                      type="button"
                      onClick={() => setPImage(imgUrl)}
                      className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                        pImage === imgUrl ? 'border-[#E86C1C]' : 'border-zinc-200'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt="Preset"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={pDesc}
                    onChange={(e) => setPDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Fabric &amp; Care
                  </label>
                  <textarea
                    rows={2}
                    value={pFabric}
                    onChange={(e) => setPFabric(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-zinc-900 hover:bg-[#E86C1C] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {editingProductId ? 'Update Product' : 'Save Product'}
                </button>
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="px-4 py-2.5 rounded-lg border border-zinc-300 text-xs font-semibold text-zinc-700 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Inventory Table */}
          <div className="bg-white rounded-xl border border-zinc-200 p-5 overflow-x-auto">
            {liveProducts.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-zinc-500">
                  No products stored in Firestore yet. Import the starter 22-item catalog or add a product above.
                </p>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedStarterCatalog}
                  className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold cursor-pointer"
                >
                  Import Starter Catalog (22 Products)
                </button>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2.5 pr-3 font-semibold">Product</th>
                    <th className="py-2.5 pr-3 font-semibold">Category</th>
                    <th className="py-2.5 pr-3 font-semibold">Price</th>
                    <th className="py-2.5 pr-3 font-semibold">Inventory Stock</th>
                    <th className="py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredProducts.map((prod) => {
                    const stockVal = prod.stock ?? 0;
                    const isLow = stockVal <= (prod.lowStockThreshold ?? 4);
                    return (
                      <tr key={prod.id}>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={prod.variants[0]?.image}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-lg object-cover object-top bg-zinc-100 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-zinc-900 truncate max-w-[260px]">
                                {prod.name}
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                {prod.sku || prod.id}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-zinc-600">{prod.categoryLabel}</td>
                        <td className="py-3 pr-3 font-semibold text-zinc-900 tabular-nums">
                          {formatKsh(prod.price)}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(prod, -1)}
                              className="w-6 h-6 rounded border border-zinc-200 flex items-center justify-center hover:bg-zinc-100 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span
                              className={`min-w-8 text-center font-bold tabular-nums ${
                                isLow ? 'text-red-600' : 'text-zinc-900'
                              }`}
                            >
                              {stockVal}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(prod, 1)}
                              className="w-6 h-6 rounded border border-zinc-200 flex items-center justify-center hover:bg-zinc-100 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            {isLow && (
                              <span className="text-[11px] font-semibold text-red-600">
                                Low
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditProduct(prod)}
                            className="p-1.5 text-zinc-500 hover:text-zinc-900 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod.id)}
                            className="p-1.5 text-zinc-500 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 4. SALES & ORDERS VIEW */}
      {activeTab === 'sales' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-zinc-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                ['all', 'pending', 'confirmed', 'paid', 'dispatched', 'delivered', 'cancelled'] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSaleFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    saleFilter === st
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowNewSale((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E86C1C] hover:bg-[#d35e12] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{showNewSale ? 'Close Sale Form' : 'Record In-Store Sale'}</span>
            </button>
          </div>

          {showNewSale && (
            <form
              onSubmit={handleCreateManualSale}
              className="bg-white rounded-xl border border-zinc-200 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4"
            >
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Product *
                </label>
                <select
                  value={saleProductId}
                  onChange={(e) => setSaleProductId(e.target.value)}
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
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Customer Name
                </label>
                <input
                  type="text"
                  value={saleCustName}
                  onChange={(e) => setSaleCustName(e.target.value)}
                  placeholder="Walk-in Customer"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Phone
                </label>
                <input
                  type="tel"
                  value={saleCustPhone}
                  onChange={(e) => setSaleCustPhone(e.target.value)}
                  placeholder="07..."
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Qty &amp; Size
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    value={saleQty}
                    onChange={(e) => setSaleQty(e.target.value)}
                    className="w-16 px-2 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums"
                  />
                  <input
                    type="text"
                    value={saleSize}
                    onChange={(e) => setSaleSize(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Payment
                </label>
                <select
                  value={salePayment}
                  onChange={(e) => setSalePayment(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm bg-white"
                >
                  <option value="M-Pesa">M-Pesa</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                </select>
              </div>

              <div className="lg:col-span-4">
                <input
                  type="text"
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                  placeholder="Optional receipt or M-Pesa transaction note..."
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                />
              </div>

              <div className="lg:col-span-2 flex items-center gap-2">
                <button
                  type="submit"
                  disabled={liveProducts.length === 0}
                  className="w-full py-2 px-4 rounded-lg bg-zinc-900 hover:bg-[#E86C1C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Complete Sale
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-xl border border-zinc-200 p-5 overflow-x-auto">
            {filteredSales.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 text-center">
                No sales match this filter yet.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2.5 pr-3 font-semibold">Ref</th>
                    <th className="py-2.5 pr-3 font-semibold">Customer</th>
                    <th className="py-2.5 pr-3 font-semibold">Items</th>
                    <th className="py-2.5 pr-3 font-semibold">Total</th>
                    <th className="py-2.5 pr-3 font-semibold">Status</th>
                    <th className="py-2.5 text-right font-semibold">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredSales.map((sale) => (
                    <tr key={sale.id}>
                      <td className="py-3 pr-3 font-semibold text-zinc-900 tabular-nums">
                        <div>{sale.orderRef}</div>
                        <div className="text-[11px] font-normal text-zinc-400 capitalize">
                          {sale.source.replace('_', ' ')}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-zinc-900">{sale.customerName}</div>
                        <div className="text-[11px] text-zinc-500">
                          {sale.customerPhone || 'No phone'} · {sale.deliveryLocation || '—'}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-zinc-600 max-w-[260px]">
                        {sale.items.map((it, i) => (
                          <div key={i} className="truncate">
                            {it.quantity}x {it.name} ({it.size})
                          </div>
                        ))}
                      </td>
                      <td className="py-3 pr-3 font-semibold text-zinc-900 tabular-nums">
                        {formatKsh(sale.totalAmount)}
                      </td>
                      <td className="py-3 pr-3">
                        <select
                          value={sale.status}
                          onChange={(e) =>
                            handleUpdateSaleStatus(sale, e.target.value as SaleStatus)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold capitalize"
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="paid">Paid</option>
                          <option value="dispatched">Dispatched</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteSale(sale.id)}
                          aria-label={`Delete ${sale.orderRef}`}
                          className="p-1.5 text-zinc-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 5. STAFF & CLIENTS VIEW */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Pending Attendant Recognition */}
          {dashboardStats.pendingAttendants.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-amber-950 font-display font-bold text-sm">
                <UserCheck className="w-4 h-4 text-amber-600" />
                <span>Pending Shop Attendant Recognition Requests</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dashboardStats.pendingAttendants.map((u) => (
                  <div
                    key={u.uid}
                    className="bg-white rounded-xl border border-amber-200 p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-zinc-900 truncate">
                        {u.displayName}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRecognizeAttendant(u)}
                        className="px-3 py-1.5 rounded-lg bg-[#157F47] hover:bg-[#11683a] text-white text-xs font-semibold cursor-pointer"
                      >
                        Recognize Attendant
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDemoteToClient(u)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 text-zinc-600 text-xs font-semibold cursor-pointer"
                      >
                        Keep Client
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Add Shop Attendant Account */}
            <div className="lg:col-span-4 bg-white rounded-xl border border-zinc-200 p-5 space-y-4 h-fit">
              <h2 className="font-display font-bold text-base text-zinc-900">
                Add Shop Attendant Account
              </h2>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Enter the attendant&apos;s name and Google email. As soon as they sign in with Google, their Shop Attendant Desk access is automatically activated (or upgraded immediately if they already signed in).
              </p>

              <form onSubmit={handleCreateInvite} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Attendant Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="e.g. Brian Mwangi"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Google Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="attendant@gmail.com"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-[#E86C1C] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Add Shop Attendant
                </button>
              </form>

              {invites.filter((inv) => inv.active).length > 0 && (
                <div className="pt-3 border-t border-zinc-100 space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Authorized Attendant Emails ({invites.filter((inv) => inv.active).length})
                  </span>
                  <ul className="space-y-1.5 text-xs">
                    {invites
                      .filter((inv) => inv.active)
                      .map((inv) => (
                        <li
                          key={inv.id}
                          className="flex items-center justify-between gap-2 bg-zinc-50 px-3 py-2 rounded-lg"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-zinc-900 truncate">{inv.name}</div>
                            <div className="text-[11px] text-zinc-500 truncate">{inv.email}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteInvite(inv.id)}
                            aria-label={`Remove ${inv.email}`}
                            className="text-zinc-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>

            {/* All Client & Attendant Accounts Table */}
            <div className="lg:col-span-8 bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display font-bold text-base text-zinc-900">
                  Client &amp; Staff Accounts ({filteredUsers.length})
                </h2>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-zinc-200 text-xs"
                  />
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <p className="text-sm text-zinc-500 py-8 text-center">
                  No registered client or attendant accounts yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500">
                        <th className="py-2 pr-3 font-semibold">Account</th>
                        <th className="py-2 pr-3 font-semibold">Contact / Delivery</th>
                        <th className="py-2 pr-3 font-semibold">Role</th>
                        <th className="py-2 pr-3 font-semibold">Status</th>
                        <th className="py-2 text-right font-semibold">Manage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredUsers.map((u) => {
                        const isAtt = u.role === 'attendant' && u.attendantApproved;
                        const isInvited = invitedEmails.has(u.email.toLowerCase());
                        return (
                          <tr key={u.uid}>
                            <td className="py-3 pr-3">
                              <div className="font-semibold text-zinc-900">{u.displayName}</div>
                              <div className="text-[11px] text-zinc-500">{u.email}</div>
                            </td>
                            <td className="py-3 pr-3 text-zinc-600">
                              <div>{u.phone || '—'}</div>
                              <div className="text-[11px] text-zinc-400 truncate max-w-[160px]">
                                {u.deliveryLocation || 'No address saved'}
                              </div>
                            </td>
                            <td className="py-3 pr-3">
                              <span className="font-semibold capitalize text-zinc-800">
                                {isAtt ? 'Shop Attendant' : 'Client'}
                              </span>
                              {!isAtt && (u.requestedRole === 'attendant' || isInvited) && (
                                <div className="text-[11px] text-[#E86C1C] font-medium">
                                  Requested Attendant
                                </div>
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              <span
                                className={`font-semibold capitalize ${
                                  u.status === 'active' ? 'text-emerald-700' : 'text-red-600'
                                }`}
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="py-3 text-right space-x-2 whitespace-nowrap">
                              {isAtt ? (
                                <button
                                  type="button"
                                  onClick={() => handleDemoteToClient(u)}
                                  className="px-2.5 py-1 rounded border border-zinc-200 text-zinc-700 hover:bg-zinc-50 font-semibold cursor-pointer"
                                >
                                  Set Client
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleRecognizeAttendant(u)}
                                  className="px-2.5 py-1 rounded bg-zinc-900 hover:bg-[#E86C1C] text-white font-semibold cursor-pointer"
                                >
                                  Make Attendant
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleToggleUserStatus(u)}
                                title={
                                  u.status === 'active' ? 'Suspend Account' : 'Reactivate Account'
                                }
                                className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                                  u.status === 'active'
                                    ? 'border-red-200 text-red-600 hover:bg-red-50'
                                    : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                {u.status === 'active' ? (
                                  <span className="inline-flex items-center gap-1">
                                    <UserX className="w-3 h-3" />
                                    Suspend
                                  </span>
                                ) : (
                                  'Activate'
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
