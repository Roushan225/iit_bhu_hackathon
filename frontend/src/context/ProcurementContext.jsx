import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  CURRENT_USER,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_AGENT_PIPELINE,
  INITIAL_NOTIFICATIONS,
  INITIAL_PURCHASE_ORDERS,
} from '../data/mockData';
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

const ProcurementContext = createContext(null);

export function ProcurementProvider({ children }) {
  const [user] = useState(CURRENT_USER);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [vendors, setVendors] = useState([]);
  const [vendorsLoading, setVendorsLoading] = useState(true);
  const [vendorsError, setVendorsError] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [inventoryError, setInventoryError] = useState(null);
  const [quotations, setQuotations] = useState([]);
  const [quotationsError, setQuotationsError] = useState(null);
  const [purchaseRequests, setPurchaseRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState(null);
  const [purchaseOrders, setPurchaseOrders] = useState(INITIAL_PURCHASE_ORDERS);
  const [agentPipeline, setAgentPipeline] = useState(INITIAL_AGENT_PIPELINE);
  const [activityLogs, setActivityLogs] = useState(INITIAL_ACTIVITY_LOGS);

  const appendLog = (entry) => {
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
  };

  const loadPurchaseRequests = useCallback(async (filters = {}) => {
    setRequestsLoading(true);
    setRequestsError(null);
    try {
      const response = await apiFetchPurchaseRequests(filters);
      setPurchaseRequests(response.data || []);
    } catch (err) {
      setRequestsError(err.message || 'Unable to load purchase requests from the server.');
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
    setInventoryError(null);
    try {
      const response = await apiFetchInventory();
      setInventory(response.data || []);
    } catch (err) {
      setInventoryError(err.message || 'Unable to load inventory from Supabase.');
      setInventory([]);
    }
  }, []);

  const loadQuotations = useCallback(async () => {
    setQuotationsError(null);
    try {
      const response = await apiFetchQuotes();
      setQuotations(response.data || []);
    } catch (err) {
      setQuotationsError(err.message || 'Unable to load quotations from Supabase.');
      setQuotations([]);
    }
  }, []);

  useEffect(() => {
    loadPurchaseRequests();
    loadVendors();
    loadInventory();
    loadQuotations();
  }, [loadPurchaseRequests, loadVendors, loadInventory, loadQuotations]);

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const submitPurchaseRequest = async (formData) => {
    const payload = {
      title: formData.title.trim(),
      itemName: formData.itemName.trim(),
      category: formData.category,
      description: formData.description.trim(),
      quantity: Number(formData.quantity),
      estimatedUnitPrice: Number(formData.estimatedUnitPrice),
      department: formData.department,
      requestedBy: formData.requestedBy.trim(),
      justification: formData.justification.trim(),
      requiredDeliveryDate: formData.requiredDeliveryDate,
    };

    const response = await apiCreatePurchaseRequest(payload);
    const created = response.data;

    setPurchaseRequests((prev) => [created, ...prev]);

    appendLog({
      actor: created.requestedBy,
      actorType: 'user',
      action: 'Submitted Purchase Request',
      target: created.requestId,
      details: `Created "${created.title}" (${created.quantity}x ${created.itemName}, Est. Total: $${created.estimatedTotalCost.toLocaleString()}).`,
      severity: 'info',
    });

    return created;
  };

  const updateRequestStatus = async (id, status, statusNotes = '') => {
    const response = await apiUpdatePurchaseRequestStatus(id, { status, statusNotes });
    const updated = response.data;

    setPurchaseRequests((prev) => prev.map((req) => (req._id === updated._id ? updated : req)));

    appendLog({
      actor: user.name,
      actorType: 'user',
      action: `Updated Request Status to ${updated.status}`,
      target: updated.requestId,
      details: statusNotes || `Purchase request ${updated.requestId} marked as ${updated.status}.`,
      severity: updated.status === 'Approved' ? 'success' : updated.status === 'Rejected' ? 'warning' : 'info',
    });

    return updated;
  };

  const addQuotation = async (quoteInput) => {
    const response = await apiCreateQuote(quoteInput);
    const newQuote = response.data;
    setQuotations((prev) => [newQuote, ...prev]);
    const totalCost = Number(newQuote.totalAmount || 0);

    appendLog({
      actor: user.name,
      actorType: 'user',
      action: 'Uploaded Vendor Quotation',
      target: newQuote.id,
      details: `Added ${newQuote.fileName} from ${newQuote.vendorName} ($${totalCost.toLocaleString()}).`,
      severity: 'info',
    });

    return newQuote;
  };

  const saveInventoryItem = async (itemInput) => {
    const response = await apiSaveInventory(itemInput.sku, itemInput);
    const saved = response.data;
    setInventory((prev) => [saved, ...prev.filter((item) => item.sku !== saved.sku)]);
    return saved;
  };

  const removeInventoryItem = async (item) => {
    await apiDeleteInventory(item.sku);
    setInventory((prev) => prev.filter((candidate) => candidate.sku !== item.sku));
  };

  const handleApprovalAction = (poId, decision, comment = '') => {
    const statusMap = {
      approve: 'Approved',
      reject: 'Rejected',
      changes: 'Changes Requested',
    };
    const nextStatus = statusMap[decision] || 'Pending Approval';

    setPurchaseOrders((prev) =>
      prev.map((po) =>
        po.id === poId
          ? {
              ...po,
              status: nextStatus,
              managerNotes: comment || po.managerNotes,
              reviewedAt: new Date().toISOString().slice(0, 10),
              reviewedBy: user.name,
            }
          : po
      )
    );

    const targetPo = purchaseOrders.find((po) => po.id === poId);

    appendLog({
      actor: user.name,
      actorType: 'user',
      action: `${nextStatus} Purchase Order ${poId}`,
      target: targetPo?.vendorName || poId,
      details: comment || `Manager action "${nextStatus}" recorded on ${poId}.`,
      severity: decision === 'approve' ? 'success' : decision === 'reject' ? 'warning' : 'info',
    });
  };

  const addVendor = async (vendorInput) => {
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
  };

  const editVendor = async (id, vendorInput) => {
    const response = await apiUpdateVendor(id, vendorInput);
    const updated = response.data;
    setVendors((prev) => prev.map((v) => (v._id === updated._id ? updated : v)));
    appendLog({
      actor: user.name,
      actorType: 'user',
      action: 'Updated Vendor Profile',
      target: `${updated.vendorId} — ${updated.companyName}`,
      details: `Modified supplier details for ${updated.companyName}.`,
      severity: 'info',
    });
    return updated;
  };

  const changeVendorStatus = async (id, status) => {
    const response = await apiUpdateVendorStatus(id, status);
    const updated = response.data;
    setVendors((prev) => prev.map((v) => (v._id === updated._id ? updated : v)));
    appendLog({
      actor: user.name,
      actorType: 'user',
      action: `Updated Vendor Status to ${updated.status}`,
      target: `${updated.vendorId} — ${updated.companyName}`,
      details: `Vendor ${updated.companyName} status changed to ${updated.status}.`,
      severity: updated.status === 'Active' ? 'success' : 'warning',
    });
    return updated;
  };

  const removeVendor = async (id, label = '') => {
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
  };

  const triggerAgentRerun = () => {
    setAgentPipeline((prev) => ({ ...prev }));
    appendLog({
      actor: 'Procurement Agent',
      actorType: 'ai',
      action: 'Re-evaluated Multi-Agent Pipeline',
      target: agentPipeline.requestId,
      details: 'Executed full re-verification across Vendor Research, Finance & Compliance nodes.',
      severity: 'info',
    });
  };

  return (
    <ProcurementContext.Provider
      value={{
        user,
        notifications,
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
        quotations,
        quotationsError,
        saveInventoryItem,
        removeInventoryItem,
        purchaseRequests,
        requestsLoading,
        requestsError,
        loadPurchaseRequests,
        submitPurchaseRequest,
        updateRequestStatus,
        purchaseOrders,
        agentPipeline,
        activityLogs,
        markAllNotificationsRead,
        addQuotation,
        handleApprovalAction,
        triggerAgentRerun,
      }}
    >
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
