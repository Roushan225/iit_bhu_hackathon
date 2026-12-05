// Frontend-only inventory service layer (demonstration mode).
// Pure calculation helpers ready to be backed by REST APIs later.

export function getFulfillableQuantity(item) {
  const available = Number(item.availableQuantity || 0);
  const reserved = Number(item.reservedQuantity || 0);
  return Math.max(0, available - reserved);
}

export function computeStockStatus(item) {
  const available = Number(item.availableQuantity || 0);
  const fulfillable = getFulfillableQuantity(item);
  const minLevel = Number(item.minimumStockLevel || 0);

  if (available <= 0 || fulfillable <= 0) {
    return 'Out of Stock';
  }
  if (fulfillable <= minLevel) {
    return 'Low Stock';
  }
  return 'In Stock';
}

export function isApproachingMinimum(item) {
  const fulfillable = getFulfillableQuantity(item);
  const minLevel = Number(item.minimumStockLevel || 0);
  if (fulfillable <= minLevel || minLevel <= 0) return false;
  const threshold = Math.ceil(minLevel * 1.25);
  return fulfillable <= threshold;
}

export function enrichInventoryItem(item) {
  const fulfillableQuantity = getFulfillableQuantity(item);
  const totalValue = Number(item.availableQuantity || 0) * Number(item.unitPrice || 0);
  const stockStatus = computeStockStatus(item);
  const approachingMin = isApproachingMinimum(item);

  return {
    ...item,
    fulfillableQuantity,
    totalValue,
    stockStatus,
    approachingMin,
  };
}

export function computeInventoryStats(enrichedItems) {
  const totalItems = enrichedItems.length;
  const totalAvailableUnits = enrichedItems.reduce((sum, i) => sum + Number(i.availableQuantity || 0), 0);
  const lowStockCount = enrichedItems.filter((i) => i.stockStatus === 'Low Stock').length;
  const outOfStockCount = enrichedItems.filter((i) => i.stockStatus === 'Out of Stock').length;
  const inStockCount = enrichedItems.filter((i) => i.stockStatus === 'In Stock').length;
  const totalValue = enrichedItems.reduce((sum, i) => sum + i.totalValue, 0);

  const categoryMap = new Map();
  enrichedItems.forEach((item) => {
    const prev = categoryMap.get(item.category) || { category: item.category, count: 0, units: 0, value: 0 };
    categoryMap.set(item.category, {
      category: item.category,
      count: prev.count + 1,
      units: prev.units + Number(item.availableQuantity || 0),
      value: prev.value + item.totalValue,
    });
  });

  const palette = ['#3B82F6', '#14B8A6', '#60A5FA', '#5EEAD4', '#93C5FD', '#1E3A5F'];
  const categoryDistribution = Array.from(categoryMap.values())
    .sort((a, b) => b.value - a.value)
    .map((entry, idx) => ({
      ...entry,
      percentage: totalValue > 0 ? Math.max(1, Math.round((entry.value / totalValue) * 100)) : 0,
      color: palette[idx % palette.length],
    }));

  return {
    totalItems,
    totalAvailableUnits,
    lowStockCount,
    outOfStockCount,
    inStockCount,
    totalValue,
    categoryDistribution,
  };
}

export function runSimulatedInventoryCheck(request, matchedItem) {
  const requestedQuantity = Number(request?.quantity || 0);

  if (!matchedItem) {
    return {
      matched: false,
      requestId: request?.id || '',
      itemName: request?.itemName || '',
      requestedQuantity,
      availableQuantity: 0,
      reservedQuantity: 0,
      availableToFulfil: 0,
      additionalRequired: requestedQuantity,
      availabilityStatus: 'Out of Stock',
      summary: `No matching SKU found in warehouse inventory for "${request?.itemName || 'requested item'}". External procurement is required for all ${requestedQuantity} unit(s).`,
    };
  }

  const availableQuantity = Number(matchedItem.availableQuantity || 0);
  const reservedQuantity = Number(matchedItem.reservedQuantity || 0);
  const availableToFulfil = Math.max(0, availableQuantity - reservedQuantity);
  const additionalRequired = Math.max(0, requestedQuantity - availableToFulfil);

  let availabilityStatus = 'In Stock';
  let summary = `Warehouse stock (${matchedItem.sku}) can fully fulfill all ${requestedQuantity} requested unit(s) without external purchasing.`;

  if (availableToFulfil === 0) {
    availabilityStatus = 'Out of Stock';
    summary = `${matchedItem.productName} (${matchedItem.sku}) has 0 unreserved units available to fulfill. External procurement is required for all ${requestedQuantity} unit(s).`;
  } else if (additionalRequired > 0) {
    availabilityStatus = 'Partially Available';
    summary = `${availableToFulfil} unit(s) of ${matchedItem.productName} can be allocated from ${matchedItem.storageLocation}; ${additionalRequired} additional unit(s) must be procured externally.`;
  }

  return {
    matched: true,
    requestId: request?.id || '',
    itemName: matchedItem.productName,
    sku: matchedItem.sku,
    storageLocation: matchedItem.storageLocation,
    requestedQuantity,
    availableQuantity,
    reservedQuantity,
    availableToFulfil,
    additionalRequired,
    availabilityStatus,
    summary,
  };
}
