// Frontend-only demonstration data and calculation helpers for Purchase Order Management (INR ₹).
import { INITIAL_PURCHASE_REQUESTS, INITIAL_VENDORS } from './mockData.js';
import { DEMO_QUOTATIONS } from './quotationMockData.js';
import { DEMO_RECOMMENDATIONS } from './recommendationData.js';

export const PO_STATUSES = [
  'Draft',
  'Awaiting Approval',
  'Approved',
  'Submitted',
  'Rejected',
  'Cancelled',
];

export const PAYMENT_TERMS_OPTIONS = [
  'Net 15',
  'Net 30',
  'Net 45',
  'Net 60',
  '50% Advance, 50% on Delivery',
  '100% Against Delivery & Inspection',
];

export const DELIVERY_TERMS_OPTIONS = [
  'FOB Destination — Freight Prepaid',
  'DDP Bengaluru DC — Unloading Included',
  'Ex-Works — Insured Courier',
  'CIF Port / Domestic Door Delivery',
];

export const DEMO_COMPANY_INFO = {
  name: 'ProcurePilot Technologies Pvt. Ltd.',
  gstin: '29AABCP4821M1Z7',
  pan: 'AABCP4821M',
  billingAddress: 'Tower B, 6th Floor, Outer Ring Road, Bellandur, Bengaluru, Karnataka 560103',
  defaultDeliveryAddress: 'ProcurePilot Central Fulfillment Hub (BLR-DC-01), Whitefield, Bengaluru 560066',
  email: 'procurement@procurepilot.io',
  phone: '+91 80 4129 7700',
};

// INR realistic reference catalog aligned with Finance & Compliance demo modules.
const PR_INR_REFERENCE = {
  'PR-2026-1042': { sku: 'HW-GPU-4090W', unitPrice: 95000, gstPercent: 18, shippingCharges: 4600, discountPercent: 2 },
  'PR-2026-1041': { sku: 'NET-CS-9300', unitPrice: 88000, gstPercent: 18, shippingCharges: 11440, discountPercent: 0 },
  'PR-2026-1040': { sku: 'RND-OSC-1GHZ', unitPrice: 118000, gstPercent: 18, shippingCharges: 4200, discountPercent: 3 },
  'PR-2026-1039': { sku: 'OFF-CHR-ERG1', unitPrice: 12500, gstPercent: 18, shippingCharges: 2500, discountPercent: 5 },
  'PR-2026-1038': { sku: 'SEC-FW-HA3', unitPrice: 130000, gstPercent: 18, shippingCharges: 4800, discountPercent: 0 },
};

const VENDOR_DIRECTORY_META = {
  'Zenith Enterprise Hardware': {
    gstin: '29AAACZ1204K1Z2',
    address: 'Plot 42, Electronics City Phase II, Bengaluru, Karnataka 560100',
    paymentTerms: 'Net 30',
  },
  'CloudScale Systems Inc.': {
    gstin: '27AADCC9918R1Z9',
    address: 'Level 9, Mindspace IT Park, Airoli, Navi Mumbai, Maharashtra 400708',
    paymentTerms: 'Net 45',
  },
  'Apex Global Supply Co.': {
    gstin: '07AABCA7732P1Z4',
    address: 'Okhla Industrial Estate Phase III, New Delhi 110020',
    paymentTerms: 'Net 15',
  },
  'Nordic Ergonomics & Office': {
    gstin: '29AABCN5401L1Z8',
    address: 'Indiranagar 100ft Road, Bengaluru, Karnataka 560038',
    paymentTerms: 'Net 30',
  },
  'Precision Lab Instruments': {
    gstin: '33AAACP8821D1Z5',
    address: 'Guindy Industrial Estate, Chennai, Tamil Nadu 600032',
    paymentTerms: 'Net 30',
  },
  'Vanguard Security Solutions': {
    gstin: '36AAACV3309Q1Z1',
    address: 'HITEC City, Madhapur, Hyderabad, Telangana 500081',
    paymentTerms: 'Net 30',
  },
};

export function calculatePoTotals({
  quantity = 0,
  unitPrice = 0,
  discountPercent = 0,
  gstPercent = 18,
  shippingCharges = 0,
}) {
  const qty = Math.max(0, Number(quantity) || 0);
  const price = Math.max(0, Number(unitPrice) || 0);
  const discPct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const gstPct = Math.max(0, Number(gstPercent) || 0);
  const shipping = Math.max(0, Number(shippingCharges) || 0);

  const subtotal = Math.round(qty * price);
  const discountAmount = Math.round(subtotal * (discPct / 100));
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const gstAmount = Math.round(taxableAmount * (gstPct / 100));
  const finalTotal = taxableAmount + gstAmount + Math.round(shipping);

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    gstAmount,
    shippingCharges: Math.round(shipping),
    finalTotal,
    totalAmount: finalTotal,
  };
}

export function getRecommendedVendorForRequest(requestId) {
  const recEntry = Object.values(DEMO_RECOMMENDATIONS).find((r) => r.requestId === requestId);
  return recEntry || null;
}

export function getPoRequestOptions(liveRequests = []) {
  const normalizedMock = INITIAL_PURCHASE_REQUESTS.map((pr) => {
    const ref = PR_INR_REFERENCE[pr.id] || {
      sku: `SKU-${pr.id.slice(-4)}`,
      unitPrice: 25000,
      gstPercent: 18,
      shippingCharges: 2500,
      discountPercent: 0,
    };
    const rec = getRecommendedVendorForRequest(pr.id);
    return {
      requestId: pr.id,
      itemName: pr.itemName,
      description: pr.specifications,
      department: pr.department,
      requestedBy: pr.requester,
      quantity: pr.quantity,
      requiredDeliveryDate: pr.requiredDeliveryDate,
      recommendedVendor: rec?.recommendedVendor || pr.recommendedVendor || '',
      sku: ref.sku,
      unitPrice: ref.unitPrice,
      gstPercent: ref.gstPercent,
      shippingCharges: ref.shippingCharges,
      discountPercent: ref.discountPercent,
    };
  });

  const normalizedLive = (liveRequests || [])
    .filter((lr) => lr.requestId && !normalizedMock.some((m) => m.requestId === lr.requestId))
    .map((lr) => ({
      requestId: lr.requestId,
      itemName: lr.itemName || lr.title,
      description: lr.description || lr.title || '',
      department: lr.department || 'Operations',
      requestedBy: lr.requestedBy || 'Procurement Requester',
      quantity: Number(lr.quantity) || 1,
      requiredDeliveryDate: lr.requiredDeliveryDate || '2026-12-28',
      recommendedVendor: '',
      sku: `PR-${lr.requestId.slice(-4)}`,
      unitPrice: Number(lr.estimatedUnitPrice) || 15000,
      gstPercent: 18,
      shippingCharges: 1500,
      discountPercent: 0,
    }));

  return [...normalizedLive, ...normalizedMock];
}

export function getPoVendorOptions(liveVendors = []) {
  const baseVendors = INITIAL_VENDORS.map((v) => {
    const meta = VENDOR_DIRECTORY_META[v.name] || {};
    return {
      vendorId: v.id,
      vendorName: v.name,
      category: v.category,
      contactPerson: v.contactName,
      email: v.email,
      phone: v.phone,
      address: meta.address || v.location,
      gstin: meta.gstin || '29AAACX0000A1Z5',
      paymentTerms: meta.paymentTerms || 'Net 30',
      avgLeadTimeDays: v.avgLeadTimeDays || 7,
      reliabilityScore: v.reliabilityScore,
    };
  });

  const extraLive = (liveVendors || [])
    .filter((lv) => lv.companyName && !baseVendors.some((b) => b.vendorName === lv.companyName))
    .map((lv) => ({
      vendorId: lv.vendorId || lv._id,
      vendorName: lv.companyName,
      category: lv.category || 'General Supply',
      contactPerson: lv.contactPerson || 'Account Manager',
      email: lv.email || '',
      phone: lv.phone || '',
      address: lv.address || 'Bengaluru, India',
      gstin: lv.gstNumber || 'Unregistered / Pending',
      paymentTerms: lv.paymentTerms || 'Net 30',
      avgLeadTimeDays: 7,
      reliabilityScore: lv.reliabilityScore ?? 85,
    }));

  return [...baseVendors, ...extraLive];
}

export function getPoQuotationOptions() {
  return DEMO_QUOTATIONS.map((q) => {
    const rec = getRecommendedVendorForRequest(q.requestId);
    const prRef = PR_INR_REFERENCE[q.requestId] || {
      sku: `SKU-${q.requestId.slice(-4)}`,
      unitPrice: Math.round((q.unitPrice || 2000) * 22),
      gstPercent: 18,
      shippingCharges: 3500,
      discountPercent: 0,
    };

    // Scale USD-authored demo quotes smoothly into realistic INR pricing if needed, preserving relative rankings
    const inrUnitPrice = Math.round((q.unitPrice || 1000) * 22);
    const inrShipping = Math.round((q.deliveryCharges || 200) * 15);
    const isRecommended = Boolean(rec && rec.recommendedVendor === q.vendorName);

    return {
      quotationId: q.id,
      referenceNumber: q.referenceNumber,
      requestId: q.requestId,
      vendorName: q.vendorName,
      itemName: q.requestTitle,
      description: q.productDetails,
      sku: prRef.sku,
      quantity: q.quantity,
      unitPrice: inrUnitPrice,
      discountPercent: isRecommended ? 2 : 0,
      gstPercent: 18,
      shippingCharges: inrShipping,
      paymentTerms: q.paymentTerms || 'Net 30',
      deliveryDays: q.deliveryDays || 5,
      status: q.status,
      isRecommended,
      validityDate: q.validityDate,
    };
  });
}

export function generateDemoPoNumber(existingOrders = []) {
  const numericSuffixes = existingOrders
    .map((po) => {
      const match = String(po.poNumber || po.id || '').match(/(\d+)$/);
      return match ? Number(match[1]) : 500;
    })
    .filter((n) => !Number.isNaN(n));
  const nextNum = (numericSuffixes.length ? Math.max(...numericSuffixes) : 500) + 1;
  return `PO-2026-${String(nextNum).padStart(4, '0')}`;
}

export const DEMO_PURCHASE_ORDERS = [
  {
    id: 'PO-2026-0501',
    poNumber: 'PO-2026-0501',
    requestId: 'PR-2026-1042',
    quotationId: 'QT-2026-901',
    isRecommendedQuote: true,
    vendorId: 'VND-001',
    vendorName: 'Zenith Enterprise Hardware',
    vendorEmail: 'enterprise@zenithhw.com',
    vendorPhone: '+1 (415) 890-3321',
    vendorAddress: 'Plot 42, Electronics City Phase II, Bengaluru, Karnataka 560100',
    vendorGstin: '29AAACZ1204K1Z2',
    department: 'AI Research & ML',
    requestedBy: 'Dr. Priya Nair',
    poDate: '2026-12-05',
    expectedDeliveryDate: '2026-12-16',
    itemName: 'AI Compute Workstation (Dual RTX 4090)',
    description: 'Dual RTX 4090 Workstation, 128GB ECC RAM, 4TB NVMe, Ubuntu 24.04 LTS pre-imaged, 36-month onsite warranty',
    sku: 'HW-GPU-4090W',
    quantity: 10,
    unitPrice: 95000,
    discountPercent: 2,
    gstPercent: 18,
    shippingCharges: 4600,
    ...calculatePoTotals({ quantity: 10, unitPrice: 95000, discountPercent: 2, gstPercent: 18, shippingCharges: 4600 }),
    deliveryAddress: DEMO_COMPANY_INFO.defaultDeliveryAddress,
    billingAddress: DEMO_COMPANY_INFO.billingAddress,
    paymentTerms: 'Net 30',
    deliveryTerms: 'DDP Bengaluru DC — Unloading Included',
    additionalNotes: 'Vendor recovery applied after Apex Global compliance check failure. Burn-in report mandatory on delivery.',
    status: 'Awaiting Approval',
    approvedBy: null,
    approvedAt: null,
    submittedAt: null,
    activityHistory: [
      {
        id: 'ACT-501-1',
        eventType: 'created',
        title: 'PO Created',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-12-05 10:15',
        description: 'Generated Draft PO from PR-2026-1042 and recommended quotation QT-2026-901.',
      },
      {
        id: 'ACT-501-2',
        eventType: 'approval_requested',
        title: 'Sent for Approval',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-12-05 11:05',
        description: 'Routed to Approval Center for Finance & VP authorization (> ₹10,00,000 policy threshold).',
      },
    ],
  },
  {
    id: 'PO-2026-0502',
    poNumber: 'PO-2026-0502',
    requestId: 'PR-2026-1041',
    quotationId: 'QT-2026-904',
    isRecommendedQuote: true,
    vendorId: 'VND-002',
    vendorName: 'CloudScale Systems Inc.',
    vendorEmail: 'sales@cloudscalesys.io',
    vendorPhone: '+1 (206) 442-9104',
    vendorAddress: 'Level 9, Mindspace IT Park, Airoli, Navi Mumbai, Maharashtra 400708',
    vendorGstin: '27AADCC9918R1Z9',
    department: 'Core Infrastructure',
    requestedBy: 'Vikram Desai',
    poDate: '2026-12-03',
    expectedDeliveryDate: '2026-12-18',
    itemName: 'Cisco Catalyst 9300 48-Port PoE+ Switch',
    description: '48-port PoE+, redundant power supplies, 3-year DNA Advantage license included',
    sku: 'NET-CS-9300',
    quantity: 8,
    unitPrice: 88000,
    discountPercent: 0,
    gstPercent: 18,
    shippingCharges: 11440,
    ...calculatePoTotals({ quantity: 8, unitPrice: 88000, discountPercent: 0, gstPercent: 18, shippingCharges: 11440 }),
    deliveryAddress: DEMO_COMPANY_INFO.defaultDeliveryAddress,
    billingAddress: DEMO_COMPANY_INFO.billingAddress,
    paymentTerms: 'Net 45',
    deliveryTerms: 'FOB Destination — Freight Prepaid',
    additionalNotes: 'Include rack mounting rails and serial manifest for IT Asset Registry.',
    status: 'Approved',
    approvedBy: 'Meera Iyer (VP Procurement)',
    approvedAt: '2026-12-04',
    submittedAt: null,
    activityHistory: [
      {
        id: 'ACT-502-1',
        eventType: 'created',
        title: 'PO Created',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-12-03 14:20',
        description: 'Created from PR-2026-1041 using recommended quote QT-2026-904.',
      },
      {
        id: 'ACT-502-2',
        eventType: 'approval_requested',
        title: 'Sent for Approval',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-12-03 15:00',
        description: 'Submitted to Approval Center following Core Infrastructure budget check.',
      },
      {
        id: 'ACT-502-3',
        eventType: 'approved',
        title: 'Approved in Approval Center',
        actor: 'Meera Iyer (VP Procurement)',
        timestamp: '2026-12-04 09:42',
        description: 'Authorized for vendor dispatch; compliant with Net 45 treasury policy.',
      },
    ],
  },
  {
    id: 'PO-2026-0503',
    poNumber: 'PO-2026-0503',
    requestId: 'PR-2026-1040',
    quotationId: 'QT-2026-906',
    isRecommendedQuote: true,
    vendorId: 'VND-005',
    vendorName: 'Precision Lab Instruments',
    vendorEmail: 'orders@precisionlab.co',
    vendorPhone: '+1 (617) 309-7820',
    vendorAddress: 'Guindy Industrial Estate, Chennai, Tamil Nadu 600032',
    vendorGstin: '33AAACP8821D1Z5',
    department: 'Hardware Engineering',
    requestedBy: 'Sanya Kapoor',
    poDate: '2026-12-05',
    expectedDeliveryDate: '2026-12-22',
    itemName: 'Digital Mixed-Signal Oscilloscope 1GHz',
    description: '4 analog + 16 digital channels with factory ISO 17025 calibration certificate',
    sku: 'RND-OSC-1GHZ',
    quantity: 4,
    unitPrice: 118000,
    discountPercent: 3,
    gstPercent: 18,
    shippingCharges: 4200,
    ...calculatePoTotals({ quantity: 4, unitPrice: 118000, discountPercent: 3, gstPercent: 18, shippingCharges: 4200 }),
    deliveryAddress: 'Hardware R&D Lab, Floor 3, Bellandur Campus, Bengaluru 560103',
    billingAddress: DEMO_COMPANY_INFO.billingAddress,
    paymentTerms: 'Net 30',
    deliveryTerms: 'Ex-Works — Insured Courier',
    additionalNotes: 'Draft awaiting confirmation of vendor bank mandate verification in Compliance Dashboard.',
    status: 'Draft',
    approvedBy: null,
    approvedAt: null,
    submittedAt: null,
    activityHistory: [
      {
        id: 'ACT-503-1',
        eventType: 'created',
        title: 'PO Created',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-12-05 16:30',
        description: 'Saved as Draft from PR-2026-1040 while Precision Lab KYC verification finishes.',
      },
    ],
  },
  {
    id: 'PO-2026-0504',
    poNumber: 'PO-2026-0504',
    requestId: 'PR-2026-1037',
    quotationId: '',
    isRecommendedQuote: false,
    vendorId: 'VND-001',
    vendorName: 'Zenith Enterprise Hardware',
    vendorEmail: 'enterprise@zenithhw.com',
    vendorPhone: '+1 (415) 890-3321',
    vendorAddress: 'Plot 42, Electronics City Phase II, Bengaluru, Karnataka 560100',
    vendorGstin: '29AAACZ1204K1Z2',
    department: 'Product Engineering',
    requestedBy: 'Ananya Verma',
    poDate: '2026-11-29',
    expectedDeliveryDate: '2026-12-11',
    itemName: '32" 4K Color-Calibrated Developer Monitors',
    description: '32-inch IPS 4K UHD USB-C PD 90W monitors with factory Delta-E < 2 calibration',
    sku: 'IT-MON-32U',
    quantity: 18,
    unitPrice: 36500,
    discountPercent: 5,
    gstPercent: 18,
    shippingCharges: 3800,
    ...calculatePoTotals({ quantity: 18, unitPrice: 36500, discountPercent: 5, gstPercent: 18, shippingCharges: 3800 }),
    deliveryAddress: DEMO_COMPANY_INFO.defaultDeliveryAddress,
    billingAddress: DEMO_COMPANY_INFO.billingAddress,
    paymentTerms: 'Net 30',
    deliveryTerms: 'DDP Bengaluru DC — Unloading Included',
    additionalNotes: 'Dispatched via insured surface freight. Palletized packaging requested.',
    status: 'Submitted',
    approvedBy: 'Meera Iyer (VP Procurement)',
    approvedAt: '2026-11-30',
    submittedAt: '2026-12-01',
    activityHistory: [
      {
        id: 'ACT-504-1',
        eventType: 'created',
        title: 'PO Created',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-11-29 11:00',
        description: 'Created Draft PO for Product Engineering workstation monitor refresh.',
      },
      {
        id: 'ACT-504-2',
        eventType: 'edited',
        title: 'PO Edited',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-11-29 13:15',
        description: 'Applied 5% volume discount agreed with Zenith account desk.',
      },
      {
        id: 'ACT-504-3',
        eventType: 'approval_requested',
        title: 'Sent for Approval',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-11-29 13:40',
        description: 'Forwarded to Approval Center.',
      },
      {
        id: 'ACT-504-4',
        eventType: 'approved',
        title: 'Approved in Approval Center',
        actor: 'Meera Iyer (VP Procurement)',
        timestamp: '2026-11-30 10:12',
        description: 'Approved within Product Engineering Q4 hardware budget.',
      },
      {
        id: 'ACT-504-5',
        eventType: 'submitted',
        title: 'Submitted to Vendor (Demo)',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-12-01 09:30',
        description: 'Issued formal PO packet to Zenith Enterprise Hardware.',
      },
    ],
  },
  {
    id: 'PO-2026-0505',
    poNumber: 'PO-2026-0505',
    requestId: 'PR-2026-1038',
    quotationId: '',
    isRecommendedQuote: false,
    vendorId: 'VND-006',
    vendorName: 'Vanguard Security Solutions',
    vendorEmail: 'gov-ent@vanguardsec.net',
    vendorPhone: '+1 (703) 618-4490',
    vendorAddress: 'HITEC City, Madhapur, Hyderabad, Telangana 500081',
    vendorGstin: '36AAACV3309Q1Z1',
    department: 'InfoSec',
    requestedBy: 'Rhea Menon',
    poDate: '2026-12-01',
    expectedDeliveryDate: '2026-12-15',
    itemName: 'Enterprise SIEM Firewall Appliances',
    description: 'High-availability firewall cluster pair + cold spare, 10Gbps SFP+ uplinks',
    sku: 'SEC-FW-HA3',
    quantity: 3,
    unitPrice: 130000,
    discountPercent: 0,
    gstPercent: 18,
    shippingCharges: 4800,
    ...calculatePoTotals({ quantity: 3, unitPrice: 130000, discountPercent: 0, gstPercent: 18, shippingCharges: 4800 }),
    deliveryAddress: DEMO_COMPANY_INFO.defaultDeliveryAddress,
    billingAddress: DEMO_COMPANY_INFO.billingAddress,
    paymentTerms: 'Net 30',
    deliveryTerms: 'FOB Destination — Freight Prepaid',
    additionalNotes: 'Blocked pending CISO InfoSec clearance and renewal of supplier registration certificate.',
    status: 'Rejected',
    approvedBy: 'Meera Iyer (VP Procurement)',
    approvedAt: '2026-12-02',
    submittedAt: null,
    activityHistory: [
      {
        id: 'ACT-505-1',
        eventType: 'created',
        title: 'PO Created',
        actor: 'Rhea Menon (InfoSec Lead)',
        timestamp: '2026-12-01 09:50',
        description: 'Drafted PO for InfoSec firewall upgrade.',
      },
      {
        id: 'ACT-505-2',
        eventType: 'approval_requested',
        title: 'Sent for Approval',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-12-01 11:20',
        description: 'Submitted to Approval Center.',
      },
      {
        id: 'ACT-505-3',
        eventType: 'rejected',
        title: 'Rejected in Approval Center',
        actor: 'Meera Iyer (VP Procurement)',
        timestamp: '2026-12-02 15:45',
        description: 'Rejected due to expired vendor business certificate and missing CISO restricted hardware sign-off.',
      },
    ],
  },
  {
    id: 'PO-2026-0506',
    poNumber: 'PO-2026-0506',
    requestId: 'PR-2026-1039',
    quotationId: '',
    isRecommendedQuote: false,
    vendorId: 'VND-004',
    vendorName: 'Nordic Ergonomics & Office',
    vendorEmail: 'b2b@nordicergo.com',
    vendorPhone: '+1 (646) 519-0042',
    vendorAddress: 'Indiranagar 100ft Road, Bengaluru, Karnataka 560038',
    vendorGstin: '29AABCN5401L1Z8',
    department: 'Workplace Operations',
    requestedBy: 'Kabir Sharma',
    poDate: '2026-12-02',
    expectedDeliveryDate: '2026-12-12',
    itemName: 'Ergonomic Mesh Task Chairs',
    description: 'Adjustable lumbar support, breathable mesh, 10-year structural frame warranty',
    sku: 'OFF-CHR-ERG1',
    quantity: 25,
    unitPrice: 12500,
    discountPercent: 5,
    gstPercent: 18,
    shippingCharges: 2500,
    ...calculatePoTotals({ quantity: 25, unitPrice: 12500, discountPercent: 5, gstPercent: 18, shippingCharges: 2500 }),
    deliveryAddress: DEMO_COMPANY_INFO.defaultDeliveryAddress,
    billingAddress: DEMO_COMPANY_INFO.billingAddress,
    paymentTerms: 'Net 30',
    deliveryTerms: 'DDP Bengaluru DC — Unloading Included',
    additionalNotes: 'Cancelled because internal warehouse BLR-DC-01 fulfilled all 25 units from surplus inventory.',
    status: 'Cancelled',
    approvedBy: null,
    approvedAt: null,
    submittedAt: null,
    activityHistory: [
      {
        id: 'ACT-506-1',
        eventType: 'created',
        title: 'PO Created',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-12-02 10:00',
        description: 'Initial Draft created prior to internal inventory allocation check.',
      },
      {
        id: 'ACT-506-2',
        eventType: 'cancelled',
        title: 'PO Cancelled',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-12-02 14:10',
        description: 'Cancelled draft after Inventory Module allocated 25 chairs internally (₹0 new spend).',
      },
    ],
  },
  {
    id: 'PO-2026-0507',
    poNumber: 'PO-2026-0507',
    requestId: 'PR-2026-1035',
    quotationId: '',
    isRecommendedQuote: false,
    vendorId: 'VND-006',
    vendorName: 'Vanguard Security Solutions',
    vendorEmail: 'gov-ent@vanguardsec.net',
    vendorPhone: '+1 (703) 618-4490',
    vendorAddress: 'HITEC City, Madhapur, Hyderabad, Telangana 500081',
    vendorGstin: '36AAACV3309Q1Z1',
    department: 'InfoSec',
    requestedBy: 'Rhea Menon',
    poDate: '2026-11-22',
    expectedDeliveryDate: '2026-11-30',
    itemName: 'Hardware Security Keys FIPS Pack (30x)',
    description: 'FIDO2 / WebAuthn FIPS 140-3 Level 2 USB-C security keys for production engineers',
    sku: 'SEC-YUB-5C',
    quantity: 30,
    unitPrice: 4800,
    discountPercent: 0,
    gstPercent: 18,
    shippingCharges: 1200,
    ...calculatePoTotals({ quantity: 30, unitPrice: 4800, discountPercent: 0, gstPercent: 18, shippingCharges: 1200 }),
    deliveryAddress: DEMO_COMPANY_INFO.defaultDeliveryAddress,
    billingAddress: DEMO_COMPANY_INFO.billingAddress,
    paymentTerms: 'Net 30',
    deliveryTerms: 'Ex-Works — Insured Courier',
    additionalNotes: 'Delivered and verified in InfoSec hardware vault.',
    status: 'Submitted',
    approvedBy: 'Meera Iyer (VP Procurement)',
    approvedAt: '2026-11-23',
    submittedAt: '2026-11-24',
    activityHistory: [
      {
        id: 'ACT-507-1',
        eventType: 'created',
        title: 'PO Created',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-11-22 10:30',
        description: 'Created Draft PO for quarterly FIPS token replenishment.',
      },
      {
        id: 'ACT-507-2',
        eventType: 'approval_requested',
        title: 'Sent for Approval',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-11-22 11:15',
        description: 'Routed to Approval Center.',
      },
      {
        id: 'ACT-507-3',
        eventType: 'approved',
        title: 'Approved in Approval Center',
        actor: 'Meera Iyer (VP Procurement)',
        timestamp: '2026-11-23 09:20',
        description: 'Approved after ISO/FIPS verification.',
      },
      {
        id: 'ACT-507-4',
        eventType: 'submitted',
        title: 'Submitted to Vendor (Demo)',
        actor: 'Aarav Mehta (Procurement Lead)',
        timestamp: '2026-11-24 08:45',
        description: 'PO dispatched to Vanguard Security Solutions.',
      },
    ],
  },
];
