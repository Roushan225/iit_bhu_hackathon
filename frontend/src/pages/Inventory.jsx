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
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import PageHeader from '../components/common/PageHeader';
import { ErrorBanner } from '../components/common/StateFeedback';

export default function Inventory() {
  const { vendors: liveVendors, purchaseRequests: liveRequests, inventory, inventoryLoading, inventoryError, loadInventory, saveInventoryItem, removeInventoryItem } = useProcurement();

  const [movements, setMovements] = useState([]);
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'alerts' | 'movements' | 'check'
  const [refreshing, setRefreshing] = useState(false);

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

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadInventory();

    } catch (error) {
      showToast(error.message || 'Could not refresh inventory.');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Warehouse & Stock"
        title="Inventory Management"
        badge={<Badge variant="sky" dot>Supabase Database</Badge>}
        subtitle="Monitor warehouse stock levels, threshold alerts, movement history, and purchase request availability."
        actions={
          <>
            <Button variant="secondary" onClick={handleRefresh} loading={refreshing}>
              <RefreshCw className={`h-3.5 w-3.5 text-[#175240] ${refreshing ? 'hidden' : ''}`} />
              Refresh
            </Button>
            <Button variant="primary" onClick={() => setFormModalState({ open: true, item: null })}>
              <Plus className="h-4 w-4" />
              Add Inventory Item
            </Button>
          </>
        }
      />

      {inventoryError && <ErrorBanner title="Inventory could not be loaded" message={inventoryError} onRetry={loadInventory} />}

      {/* Toast Notification */}
      {notification && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#C5E2D4] bg-[#EAF3EF] px-4 py-3 text-xs font-semibold text-[#134234]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#175240]" />
            <span>{notification}</span>
          </div>
          <button type="button" onClick={() => setNotification('')} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex w-full overflow-x-auto gap-1.5 rounded-2xl border border-[#DCE3DF] bg-white p-1.5 shadow-2xs sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'directory'
              ? 'border border-[#CEE2D8] bg-gradient-to-r from-[#EAF3EF] to-[#EAF3EF] text-[#16231E]'
              : 'text-slate-500 hover:text-[#16231E]'
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5 text-[#175240]" />
          Overview &amp; Directory
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'alerts'
              ? 'border border-[#CEE2D8] bg-gradient-to-r from-[#EAF3EF] to-[#EAF3EF] text-[#16231E]'
              : 'text-slate-500 hover:text-[#16231E]'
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
          className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'movements'
              ? 'border border-[#CEE2D8] bg-gradient-to-r from-[#EAF3EF] to-[#EAF3EF] text-[#16231E]'
              : 'text-slate-500 hover:text-[#16231E]'
          }`}
        >
          <History className="h-3.5 w-3.5 text-[#1B5E4A]" />
          Stock Movements
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('check')}
          className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'check'
              ? 'border border-[#CEE2D8] bg-gradient-to-r from-[#EAF3EF] to-[#EAF3EF] text-[#16231E]'
              : 'text-slate-500 hover:text-[#16231E]'
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5 text-[#175240]" />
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
            loading={refreshing || inventoryLoading}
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
