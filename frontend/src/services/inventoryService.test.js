import { describe, expect, it } from 'vitest';
import {
  computeInventoryStats,
  computeStockStatus,
  enrichInventoryItem,
  getFulfillableQuantity,
  isApproachingMinimum,
  previewInventory,
} from './inventoryService';

describe('inventoryService', () => {
  it('calculates fulfillable quantity and clamps negative values to 0', () => {
    expect(getFulfillableQuantity({ availableQuantity: 10, reservedQuantity: 3 })).toBe(7);
    expect(getFulfillableQuantity({ availableQuantity: 2, reservedQuantity: 5 })).toBe(0);
    expect(getFulfillableQuantity({})).toBe(0);
  });

  it('classifies stock status and approaching minimum boundaries', () => {
    expect(computeStockStatus({ availableQuantity: 0, reservedQuantity: 0, minimumStockLevel: 5 })).toBe('Out of Stock');
    expect(computeStockStatus({ availableQuantity: 4, reservedQuantity: 4, minimumStockLevel: 5 })).toBe('Out of Stock');
    expect(computeStockStatus({ availableQuantity: 10, reservedQuantity: 5, minimumStockLevel: 5 })).toBe('Low Stock');
    expect(computeStockStatus({ availableQuantity: 20, reservedQuantity: 5, minimumStockLevel: 5 })).toBe('In Stock');

    expect(isApproachingMinimum({ availableQuantity: 13, reservedQuantity: 2, minimumStockLevel: 10 })).toBe(true);
    expect(isApproachingMinimum({ availableQuantity: 15, reservedQuantity: 0, minimumStockLevel: 10 })).toBe(false);
  });

  it('computes inventory statistics and previews request coverage', () => {
    const items = [
      enrichInventoryItem({
        sku: 'SKU-1',
        productName: 'Laptop',
        category: 'IT Infrastructure',
        availableQuantity: 10,
        reservedQuantity: 2,
        minimumStockLevel: 4,
        unitPrice: 50000,
        storageLocation: 'BLR-01',
      }),
      enrichInventoryItem({
        sku: 'SKU-2',
        productName: 'Switch',
        category: 'Cloud & Networking',
        availableQuantity: 2,
        reservedQuantity: 2,
        minimumStockLevel: 3,
        unitPrice: 20000,
        storageLocation: 'MUM-01',
      }),
    ];

    const stats = computeInventoryStats(items);
    expect(stats.totalItems).toBe(2);
    expect(stats.totalAvailableUnits).toBe(12);
    expect(stats.inStockCount).toBe(1);
    expect(stats.outOfStockCount).toBe(1);
    expect(stats.totalValue).toBe(540000);

    const partial = previewInventory({ id: 'PR-1', itemName: 'Laptop', quantity: 10 }, items[0]);
    expect(partial.availabilityStatus).toBe('Partially Available');
    expect(partial.availableToFulfil).toBe(8);
    expect(partial.additionalRequired).toBe(2);

    const unmatched = previewInventory({ id: 'PR-2', itemName: 'Unknown', quantity: 5 }, null);
    expect(unmatched.matched).toBe(false);
    expect(unmatched.additionalRequired).toBe(5);
  });
});
