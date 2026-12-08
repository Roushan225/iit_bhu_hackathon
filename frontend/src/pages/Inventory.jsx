import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  History,
  LayoutDashboard,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import {
  INVENTORY_CATEGORIES,
} from '../data/inventoryData';
import { computeInventoryStats, enrichInventoryItem } from '../services/inventoryService';
import InventoryStats from '../components/inventory/InventoryStats';
import InventoryTable from '../components/inventory/InventoryTable';
import InventoryForm from '../components/inventory/InventoryForm';
import InventoryDetailModal from '../components/inventory/InventoryDetailModal';
import StockAlerts from '../components/inventory/StockAlerts';
import StockMovementTable from '../components/inventory/StockMovementTable';
import InventoryCheckPanel from '../components/inventory/InventoryCheckPanel';
import { ErrorBanner } from '../components/common/StateFeedback';

export default function Inventory() {
  const { vendors: liveVendors, purchaseRequests: liveRequests, inventory, inventoryError, loadInventory, saveInventoryItem, removeInventoryItem } = useProcurement();

  const [movements, setMovements] = useState([]);
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'alerts' | 'movements' | 'check'
  const [loadingDemo, setLoadingDemo] = useState(false);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('updated_desc');

  // Modals & toast
  const [formModalState, setFormModalState] = useState({ open: false, item: null });
  const [detailItemId, setDetailItemId] = useState(null);
  const [notification, setNotification] = useState('');

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 4500);
  };

  const enrichedItems = useMemo(() => inventory.map(enrichInventoryItem), [inventory]);
  const stats = useMemo(() => computeInventoryStats(enrichedItems), [enrichedItems]);

  const alertCount = useMemo(
    () => enrichedItems.filter((i) => i.stockStatus !== 'In Stock' || i.approachingMin).length,
    [enrichedItems]
  );

  const selectedDetailItem = useMemo(
    () => enrichedItems.find((i) => i.id === detailItemId) || null,
    [enrichedItems, detailItemId]
  );

  const availableSuppliers = useMemo(() => {
    const liveNames = liveVendors.map((v) => v.companyName).filter(Boolean);
    return [...new Set(liveNames)];
  }, [liveVendors]);

  const availableRequests = useMemo(() => {
    const liveMapped = liveRequests.map((r) => ({
      id: r.requestId,
      title: r.title,
      itemName: r.itemName,
      department: r.department,
      quantity: r.quantity,
      isLive: true,
    }));
    return liveMapped;
  }, [liveRequests]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = enrichedItems.filter((item) => {
      const matchesSearch =
        !q ||
        item.productName.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.storageLocation.toLowerCase().includes(q);
      const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
      const matchesStatus = statusFilter === 'All' || item.stockStatus === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name_asc') return a.productName.localeCompare(b.productName);
      if (sortBy === 'stock_asc') return a.availableQuantity - b.availableQuantity;
      if (sortBy === 'value_desc') return b.totalValue - a.totalValue;
      return b.lastUpdated.localeCompare(a.lastUpdated);
    });
  }, [enrichedItems, search, categoryFilter, statusFilter, sortBy]);

  const handleSaveItem = async (formData) => {
    const today = new Date().toISOString().slice(0, 10);

    if (formModalState.item) {
      const existing = formModalState.item;
      const saved = await saveInventoryItem(formData);

      if (existing.availableQuantity !== formData.availableQuantity) {
        setMovements((prev) => [
          {
            id: `MOV-${Date.now()}`,
            itemId: existing.id,
            productName: formData.productName,
            sku: formData.sku,
            movementType: 'Stock Adjusted',
            quantity: Math.abs(formData.availableQuantity - existing.availableQuantity),
            previousStock: existing.availableQuantity,
            updatedStock: formData.availableQuantity,
            date: today,
            reference: 'Manual inventory edit',
          },
          ...prev,
        ]);
      }

      showToast(`Updated "${saved.productName}" (${saved.sku}) in the database.`);
    } else {
      const newItem = await saveInventoryItem(formData);

      if (newItem.availableQuantity > 0) {
        setMovements((prev) => [
          {
            id: `MOV-${Date.now()}`,
            itemId: newItem.id,
            productName: newItem.productName,
            sku: newItem.sku,
            movementType: 'Stock Added',
            quantity: newItem.availableQuantity,
            previousStock: 0,
            updatedStock: newItem.availableQuantity,
            date: today,
            reference: `Initial Stock Registration (${newItem.id})`,
          },
          ...prev,
        ]);
      }

      showToast(`Added "${newItem.productName}" (${newItem.sku}) to the database.`);
    }
  };

  const handleDeleteItem = async (item) => {
    try {
      await removeInventoryItem(item);
      showToast(`Deleted inventory item "${item.productName}" (${item.sku}).`);
    } catch (error) {
      showToast(error.message || 'Could not delete inventory item.');
    }
  };

  const handleSimulateRefresh = async () => {
    setLoadingDemo(true);
    try {
      await loadInventory();
      showToast('Inventory refreshed from Supabase.');
    } catch (error) {
      showToast(error.message || 'Could not refresh inventory.');
    } finally {
      setLoadingDemo(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">
              Inventory Management
            </h2>
            <span className="rounded-full border border-[#CFE2FA] bg-[#EBF4FF] px-3 py-0.5 text-[11px] font-semibold text-[#2563EB]">
              Supabase Database
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Monitor warehouse stock levels, threshold alerts, movement history, and purchase request availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSimulateRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#13294B] shadow-2xs transition hover:bg-[#F4F8FE]"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#3B82F6] ${loadingDemo ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setFormModalState({ open: true, item: null })}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.28)] transition hover:brightness-105"
          >
            <Plus className="h-4 w-4" />
            Add Inventory Item
          </button>
        </div>
      </div>

      {inventoryError && <ErrorBanner title="Inventory could not be loaded" message={inventoryError} onRetry={loadInventory} />}

      {/* Toast Notification */}
      {notification && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#BDECE4] bg-[#E6F8F5] px-4 py-3 text-xs font-semibold text-[#0F766E]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488]" />
            <span>{notification}</span>
          </div>
          <button type="button" onClick={() => setNotification('')} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#DCE7F5] bg-white p-1.5 shadow-2xs w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'directory'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5 text-[#2563EB]" />
          Overview &amp; Directory
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'alerts'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
          Stock Alerts
          {alertCount > 0 && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              {alertCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('movements')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'movements'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <History className="h-3.5 w-3.5 text-[#3B82F6]" />
          Stock Movements
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('check')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'check'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5 text-[#0D9488]" />
          PR Inventory Check
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'directory' && (
        <div className="space-y-6">
          <InventoryStats
            stats={stats}
            items={enrichedItems}
            onSelectItem={(item) => setDetailItemId(item.id)}
            onOpenAlerts={() => setActiveTab('alerts')}
          />
          <InventoryTable
            items={filteredAndSorted}
            totalCount={enrichedItems.length}
            categories={INVENTORY_CATEGORIES}
            search={search}
            setSearch={setSearch}
            categoryFilter={categoryFilter}
            setCategoryFilter={setCategoryFilter}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            sortBy={sortBy}
            setSortBy={setSortBy}
            loading={loadingDemo}
            onViewItem={(item) => setDetailItemId(item.id)}
            onEditItem={(item) => setFormModalState({ open: true, item })}
          />
        </div>
      )}

      {activeTab === 'alerts' && (
        <StockAlerts items={enrichedItems} onViewItem={(item) => setDetailItemId(item.id)} />
      )}

      {activeTab === 'movements' && (
        <div className="space-y-3">
          <p className="text-xs text-slate-500">Stock movement entries are kept for this browser session; current inventory quantities are saved in Supabase.</p>
          <StockMovementTable movements={movements} />
        </div>
      )}

      {activeTab === 'check' && (
        <InventoryCheckPanel requests={availableRequests} items={enrichedItems} />
      )}

      {/* Add / Edit Item Modal */}
      <InventoryForm
        isOpen={formModalState.open}
        initialItem={formModalState.item}
        existingItems={inventory}
        suppliers={availableSuppliers}
        onClose={() => setFormModalState({ open: false, item: null })}
        onSubmit={handleSaveItem}
      />

      {/* Item Detail Modal */}
      <InventoryDetailModal
        item={selectedDetailItem}
        isOpen={Boolean(selectedDetailItem)}
        onClose={() => setDetailItemId(null)}
        onEdit={(item) => setFormModalState({ open: true, item })}
        onDelete={handleDeleteItem}
      />
    </div>
  );
}
