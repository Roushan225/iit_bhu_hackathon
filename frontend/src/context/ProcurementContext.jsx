import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createPurchaseRequest as apiCreatePurchaseRequest,
  fetchPurchaseRequests as apiFetchPurchaseRequests,
  updatePurchaseRequestStatus as apiUpdatePurchaseRequestStatus,
} from '../services/requestApi';
import {
  createVendor as apiCreateVendor,
  deleteVendor as apiDeleteVendor,
  fetchVendors as apiFetchVendors,
  updateVendor as apiUpdateVendor,
  updateVendorStatus as apiUpdateVendorStatus,
} from '../services/vendorApi';
import { fetchInventory as apiFetchInventory, saveInventoryItem as apiSaveInventory, deleteInventoryItem as apiDeleteInventory } from '../services/inventoryApi';
import { fetchQuotes as apiFetchQuotes, createQuote as apiCreateQuote } from '../services/quoteApi';
import { fetchWorkflowHistory as apiFetchWorkflowHistory } from '../services/procurementApi';

const ProcurementContext = createContext(null);
const READ_ALERTS_KEY = 'procurepilot.readAlertIds';

function loadReadAlertIds() {
  try {
    const raw = window.sessionStorage.getItem(READ_ALERTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function ProcurementProvider({ children }) {
  const [user] = useState({ name: 'Jordan Miller', role: 'Head of Sourcing', initials: 'JM' });
  const [readAlertIds, setReadAlertIds] = useState(loadReadAlertIds);
  const [vendors, setVendors] = useState([]);
  const [vendorsLoading, setVendorsLoading] = useState(true);
  const [vendorsError, setVendorsError] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [inventoryError, setInventoryError] = useState(null);
  const [quotations, setQuotations] = useState([]);
  const [quotationsLoading, setQuotationsLoading] = useState(true);
  const [quotationsError, setQuotationsError] = useState(null);
  const [purchaseRequests, setPurchaseRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState(null);
  const [requestsErrorStatus, setRequestsErrorStatus] = useState(null);
  const [workflows, setWorkflows] = useState([]);
  const [workflowsLoading, setWorkflowsLoading] = useState(true);
  const [workflowsError, setWorkflowsError] = useState(null);
  const [activityLogs, setActivityLogs] = useState([]);

  const appendLog = useCallback((entry) => {
    const now = new Date();
    const timestamp = now.toISOString().replace('T', ' ').slice(0, 19);
    setActivityLogs((prev) => [
      {
        id: `LOG-${500 + prev.length + 1}`,
        timestamp,
        ...entry,
      },
      ...prev,
    ]);
  }, []);

  const loadPurchaseRequests = useCallback(async (filters = {}) => {
    setRequestsLoading(true);
    setRequestsError(null);
    setRequestsErrorStatus(null);
    try {
      const response = await apiFetchPurchaseRequests(filters);
      setPurchaseRequests(response.data || []);
    } catch (err) {
      setRequestsErrorStatus(err?.status ?? null);
      setRequestsError(
        err?.status === 500
          ? 'Purchase requests endpoint returned HTTP 500 (Internal Server Error). Backend /api/requests requires attention.'
          : err.message || 'Unable to load purchase requests from the server.'
      );
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  const loadVendors = useCallback(async (filters = {}) => {
    setVendorsLoading(true);
    setVendorsError(null);
    try {
      const response = await apiFetchVendors(filters);
      setVendors(response.data || []);
    } catch (err) {
      setVendorsError(err.message || 'Unable to load vendors from the server.');
    } finally {
      setVendorsLoading(false);
    }
  }, []);

  const loadInventory = useCallback(async () => {
    setInventoryLoading(true);
    setInventoryError(null);
    try {
      const response = await apiFetchInventory();
      setInventory(response.data || []);
    } catch (err) {
      setInventoryError(err.message || 'Unable to load inventory from Supabase.');
    } finally {
      setInventoryLoading(false);
    }
  }, []);

  const loadQuotations = useCallback(async () => {
    setQuotationsLoading(true);
    setQuotationsError(null);
    try {
      const response = await apiFetchQuotes();
      setQuotations(response.data || []);
    } catch (err) {
      setQuotationsError(err.message || 'Unable to load quotations from Supabase.');
    } finally {
      setQuotationsLoading(false);
    }
  }, []);

  const loadWorkflows = useCallback(async () => {
    setWorkflowsLoading(true);
    setWorkflowsError(null);
    try {
      const rows = await apiFetchWorkflowHistory();
      setWorkflows(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setWorkflowsError(err.message || 'Unable to load workflow history from the server.');
    } finally {
      setWorkflowsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPurchaseRequests();
    loadVendors();
    loadInventory();
    loadQuotations();
    loadWorkflows();
  }, [loadPurchaseRequests, loadVendors, loadInventory, loadQuotations, loadWorkflows]);

  const persistReadAlertIds = (nextIds) => {
    try {
      window.sessionStorage.setItem(READ_ALERTS_KEY, JSON.stringify(nextIds));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  };

  const markNotificationRead = useCallback((alertId) => {
    if (!alertId) return;
    setReadAlertIds((prev) => {
      if (prev.includes(alertId)) return prev;
      const next = [...prev, alertId];
      persistReadAlertIds(next);
      return next;
    });
  }, []);

  const markAllNotificationsRead = useCallback((alertIds = []) => {
    if (!Array.isArray(alertIds) || alertIds.length === 0) return;
    setReadAlertIds((prev) => {
      const merged = Array.from(new Set([...prev, ...alertIds]));
      persistReadAlertIds(merged);
      return merged;
    });
  }, []);

  const submitPurchaseRequest = useCallback(async (formData) => {
    const specsList = Array.isArray(formData.specifications)
      ? formData.specifications
      : String(formData.specifications || '')
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);

    const payload = {
      title: formData.title.trim(),
      itemName: formData.itemName.trim(),
      category: formData.category,
      description: formData.description.trim(),
      quantity: Number(formData.quantity),
      currency: formData.currency,
      estimatedUnitPrice: Number(formData.estimatedUnitPrice),
      department: formData.department,
      requestedBy: formData.requestedBy.trim(),
      justification: formData.justification.trim(),
      requiredDeliveryDate: formData.requiredDeliveryDate,
      deliveryLocation: (formData.deliveryLocation || '').trim(),
      specifications: specsList,
    };

    const response = await apiCreatePurchaseRequest(payload);
    const created = response.data;

    setPurchaseRequests((prev) => [created, ...prev]);

    appendLog({
      actor: created.requestedBy,
      actorType: 'user',
      action: 'Submitted Purchase Request',
      target: created.requestId,
      details: `Created "${created.title}" (${created.quantity}x ${created.itemName}, Est. total ${created.currency} ${created.estimatedTotalCost.toLocaleString()}).`,
      severity: 'info',
    });

    return created;
  }, [appendLog]);

  const updateRequestStatus = useCallback(async (id, status, statusNotes = '') => {
    const response = await apiUpdatePurchaseRequestStatus(id, { status, statusNotes });
    const updated = response.data;

    setPurchaseRequests((prev) =>
      prev.map((req) =>
        (updated._id && req._id === updated._id) || req.requestId === updated.requestId ? updated : req
      )
    );

    appendLog({
      actor: user.name,
      actorType: 'user',
      action: `Updated Request Status to ${updated.status}`,
      target: updated.requestId,
      details: statusNotes || `Purchase request ${updated.requestId} marked as ${updated.status}.`,
      severity: updated.status === 'Approved' ? 'success' : updated.status === 'Rejected' ? 'warning' : 'info',
    });

    return updated;
  }, [appendLog, user.name]);

  const addQuotation = useCallback(async (quoteInput) => {
    const response = await apiCreateQuote(quoteInput);
    const newQuote = response.data;
    setQuotations((prev) => [newQuote, ...prev]);
    const totalCost = Number(newQuote.totalAmount || 0);

    appendLog({
      actor: user.name,
      actorType: 'user',
      action: 'Uploaded Vendor Quotation',
      target: newQuote.id,
      details: `Added ${newQuote.fileName} from ${newQuote.vendorName} (${newQuote.currency} ${totalCost.toLocaleString()}).`,
      severity: 'info',
    });

    return newQuote;
  }, [appendLog, user.name]);

  const saveInventoryItem = useCallback(async (itemInput) => {
    const response = await apiSaveInventory(itemInput.sku, itemInput);
    const saved = response.data;
    setInventory((prev) => [
      saved,
      ...prev.filter((item) => item.sku?.toLowerCase() !== saved.sku?.toLowerCase()),
    ]);
    appendLog({
      actor: user.name,
      actorType: 'user',
      action: 'Saved Inventory SKU',
      target: saved.sku,
      details: `Updated ${saved.productName} (${saved.availableQuantity} available, ${saved.reservedQuantity} reserved).`,
      severity: 'info',
    });
    return saved;
  }, [appendLog, user.name]);

  const removeInventoryItem = useCallback(async (item) => {
    await apiDeleteInventory(item.sku);
    setInventory((prev) => prev.filter((candidate) => candidate.sku?.toLowerCase() !== item.sku?.toLowerCase()));
    appendLog({
      actor: user.name,
      actorType: 'user',
      action: 'Deleted Inventory SKU',
      target: item.sku,
      details: `Removed ${item.productName || item.sku} from warehouse inventory.`,
      severity: 'warning',
    });
  }, [appendLog, user.name]);

  const addVendor = useCallback(async (vendorInput) => {
    const response = await apiCreateVendor(vendorInput);
    const created = response.data;
    setVendors((prev) => [created, ...prev]);
    appendLog({
      actor: user.name,
      actorType: 'user',
      action: 'Registered New Vendor',
      target: `${created.vendorId} — ${created.companyName}`,
      details: `Onboarded ${created.companyName} under ${created.category} (${created.status}).`,
      severity: 'info',
    });
    return created;
  }, [appendLog, user.name]);

  const editVendor = useCallback(async (id, vendorInput) => {
    const response = await apiUpdateVendor(id, vendorInput);
    const updated = response.data;
    setVendors((prev) =>
      prev.map((v) =>
        (updated._id && v._id === updated._id) || v.vendorId === updated.vendorId ? updated : v
      )
    );
    appendLog({
      actor: user.name,
      actorType: 'user',
      action: 'Updated Vendor Profile',
      target: `${updated.vendorId} — ${updated.companyName}`,
      details: `Modified supplier details for ${updated.companyName}.`,
      severity: 'info',
    });
    return updated;
  }, [appendLog, user.name]);

  const changeVendorStatus = useCallback(async (id, status) => {
    const response = await apiUpdateVendorStatus(id, status);
    const updated = response.data;
    setVendors((prev) =>
      prev.map((v) =>
        (updated._id && v._id === updated._id) || v.vendorId === updated.vendorId ? updated : v
      )
    );
    appendLog({
      actor: user.name,
      actorType: 'user',
      action: `Updated Vendor Status to ${updated.status}`,
      target: `${updated.vendorId} — ${updated.companyName}`,
      details: `Vendor ${updated.companyName} status changed to ${updated.status}.`,
      severity: updated.status === 'Active' ? 'success' : 'warning',
    });
    return updated;
  }, [appendLog, user.name]);

  const removeVendor = useCallback(async (id, label = '') => {
    const response = await apiDeleteVendor(id);
    setVendors((prev) => prev.filter((v) => v._id !== id && v.vendorId !== id));
    appendLog({
      actor: user.name,
      actorType: 'user',
      action: 'Deleted Vendor',
      target: label || id,
      details: response.message || `Removed vendor ${label || id} from directory.`,
      severity: 'warning',
    });
    return response;
  }, [appendLog, user.name]);

  const refreshAll = useCallback(
    () =>
      Promise.all([
        loadPurchaseRequests(),
        loadVendors(),
        loadInventory(),
        loadQuotations(),
        loadWorkflows(),
      ]),
    [loadPurchaseRequests, loadVendors, loadInventory, loadQuotations, loadWorkflows]
  );

  const contextValue = useMemo(
    () => ({
      user,
      vendors,
      vendorsLoading,
      vendorsError,
      loadVendors,
      loadInventory,
      loadQuotations,
      addVendor,
      editVendor,
      changeVendorStatus,
      removeVendor,
      inventory,
      inventoryError,
      inventoryLoading,
      quotations,
      quotationsError,
      quotationsLoading,
      saveInventoryItem,
      removeInventoryItem,
      purchaseRequests,
      requestsLoading,
      requestsError,
      requestsErrorStatus,
      loadPurchaseRequests,
      refreshAll,
      workflows,
      workflowsLoading,
      workflowsError,
      loadWorkflows,
      submitPurchaseRequest,
      updateRequestStatus,
      activityLogs,
      appendLog,
      readAlertIds,
      markNotificationRead,
      markAllNotificationsRead,
      addQuotation,
    }),
    [
      user,
      vendors,
      vendorsLoading,
      vendorsError,
      loadVendors,
      loadInventory,
      loadQuotations,
      addVendor,
      editVendor,
      changeVendorStatus,
      removeVendor,
      inventory,
      inventoryError,
      inventoryLoading,
      quotations,
      quotationsError,
      quotationsLoading,
      saveInventoryItem,
      removeInventoryItem,
      purchaseRequests,
      requestsLoading,
      requestsError,
      requestsErrorStatus,
      loadPurchaseRequests,
      refreshAll,
      workflows,
      workflowsLoading,
      workflowsError,
      loadWorkflows,
      submitPurchaseRequest,
      updateRequestStatus,
      activityLogs,
      appendLog,
      readAlertIds,
      markNotificationRead,
      markAllNotificationsRead,
      addQuotation,
    ]
  );

  return (
    <ProcurementContext.Provider value={contextValue}>
      {children}
    </ProcurementContext.Provider>
  );
}

export function useProcurement() {
  const ctx = useContext(ProcurementContext);
  if (!ctx) {
    throw new Error('useProcurement must be used within a ProcurementProvider');
  }
  return ctx;
}
