import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ClipboardCheck,
  History,
  LayoutDashboard,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import { INVENTORY_CATEGORIES } from '../data/inventoryData';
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
  const {
    vendors: liveVendors,
    purchaseRequests: liveRequests,
    inventory,
    inventoryLoading,
    inventoryError,
    loadInventory,
    saveInventoryItem,
    removeInventoryItem,
  } = useProcurement();

  const [movements, setMovements] = useState([]);
  const [activeTab, setActiveTab] = useState('directory');
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('updated_desc');

  const [searchParams, setSearchParams] = useSearchParams();
  const [formModalState, setFormModalState] = useState({ open: false, item: null });
  const [detailItemId, setDetailItemId] = useState(() => searchParams.get('selected'));

  useEffect(() => {
    const paramSelected = searchParams.get('selected');
    if (paramSelected) {
      setActiveTab('directory');
      setDetailItemId(paramSelected);
    }
  }, [searchParams]);

  const closeDetailModal = () => {
    setDetailItemId(null);
    if (searchParams.has('selected')) {
      const next = new URLSearchParams(searchParams);
      next.delete('selected');
      setSearchParams(next, { replace: true });
    }
  };

  const showToast = (msg, isError = false) => {
    if (isError) toast.error(msg);
    else toast.success(msg);
  };

  const enrichedItems = useMemo(() => inventory.map(enrichInventoryItem), [inventory]);
  const stats = useMemo(() => computeInventoryStats(enrichedItems), [enrichedItems]);

  const alertCount = useMemo(
    () => enrichedItems.filter((i) => i.stockStatus !== 'In Stock' || i.approachingMin).length,
    [enrichedItems]
  );

  const selectedDetailItem = useMemo(
    () => enrichedItems.find((i) => i.id === detailItemId || i.sku === detailItemId) || null,
    [enrichedItems, detailItemId]
  );

  const availableSuppliers = useMemo(() => {
    const liveNames = liveVendors.map((v) => v.companyName).filter(Boolean);
    return [...new Set(liveNames)];
  }, [liveVendors]);

  const availableRequests = useMemo(
    () =>
      liveRequests.map((r) => ({
        id: r.requestId,
        title: r.title,
        itemName: r.itemName,
        department: r.department,
        quantity: r.quantity,
      })),
    [liveRequests]
  );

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
      return (b.lastUpdated || '').localeCompare(a.lastUpdated || '');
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
    await removeInventoryItem(item);
    showToast(`Deleted inventory item "${item.productName}" (${item.sku}).`);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadInventory();
    } catch (error) {
      showToast(error.message || 'Could not refresh inventory.', true);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
            WAREHOUSE TELEMETRY
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">Inventory Management</h1>
            <span className="rounded-full border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-3 py-0.5 text-[11px] font-semibold text-[#2DD4BF]">
              Supabase Database
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Monitor warehouse stock levels, threshold alerts, movement history, and purchase request availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setFormModalState({ open: true, item: null })}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4]"
          >
            <Plus className="h-4 w-4" />
            Add Inventory Item
          </button>
        </div>
      </div>

      {inventoryError && <ErrorBanner title="Inventory could not be loaded" message={inventoryError} onRetry={loadInventory} />}

      {/* Navigation Tabs */}
      <div className="flex w-fit flex-wrap gap-1 rounded-xl border border-white/[0.09] bg-[#0D0F14] p-1">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'directory' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5" />
          Overview &amp; Directory
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'alerts' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          Stock Alerts
          {alertCount > 0 && (
            <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
              {alertCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('movements')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'movements' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          <History className="h-3.5 w-3.5 text-[#A78BFA]" />
          Stock Movements
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('check')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'check' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5 text-emerald-400" />
          PR Inventory Check
        </button>
      </div>

      {/* Tab Content */}
      {inventoryError ? null : (
        <>
          {activeTab === 'directory' && (
            <div className="space-y-6">
              <InventoryStats
                stats={stats}
                items={enrichedItems}
                onSelectItem={(item) => setDetailItemId(item.id || item.sku)}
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
                loading={refreshing || inventoryLoading}
                onViewItem={(item) => setDetailItemId(item.id || item.sku)}
                onEditItem={(item) => setFormModalState({ open: true, item })}
              />
            </div>
          )}

          {activeTab === 'alerts' && (
            <StockAlerts items={enrichedItems} onViewItem={(item) => setDetailItemId(item.id || item.sku)} />
          )}

          {activeTab === 'movements' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Stock movement entries are kept for this browser session; current inventory quantities are saved in Supabase.
              </p>
              <StockMovementTable movements={movements} />
            </div>
          )}

          {activeTab === 'check' && <InventoryCheckPanel requests={availableRequests} items={enrichedItems} />}
        </>
      )}

      <InventoryForm
        isOpen={formModalState.open}
        initialItem={formModalState.item}
        existingItems={inventory}
        suppliers={availableSuppliers}
        onClose={() => setFormModalState({ open: false, item: null })}
        onSubmit={handleSaveItem}
      />

      <InventoryDetailModal
        item={selectedDetailItem}
        isOpen={Boolean(selectedDetailItem)}
        onClose={closeDetailModal}
        onEdit={(item) => setFormModalState({ open: true, item })}
        onDelete={handleDeleteItem}
      />
    </div>
  );
}
