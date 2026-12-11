import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InventoryForm from '../components/inventory/InventoryForm';
import InventoryTable from '../components/inventory/InventoryTable';
import InventoryDetailModal from '../components/inventory/InventoryDetailModal';
import { enrichInventoryItem } from '../services/inventoryService';
import { INVENTORY_CATEGORIES } from '../data/inventoryData';
import { testInventory } from './fixtures';

describe('Inventory components & integration', () => {
  it('locks SKU during edit and prevents duplicate submissions', async () => {
    const user = userEvent.setup();
    let resolveSave;
    const onSubmit = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        })
    );
    const onClose = vi.fn();

    render(
      <InventoryForm
        isOpen
        initialItem={testInventory[0]}
        existingItems={testInventory}
        suppliers={['Zenith Enterprise Hardware']}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );

    const skuInput = screen.getByLabelText(/sku/i);
    expect(skuInput).toBeDisabled();
    expect(skuInput).toHaveValue('HW-LAP-16');

    const saveBtn = screen.getByRole('button', { name: /save changes/i });
    await user.click(saveBtn);
    await user.click(saveBtn);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].sku).toBe('HW-LAP-16');

    resolveSave();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('sorts the complete filtered dataset before paginating InventoryTable', async () => {
    const user = userEvent.setup();
    const enriched = testInventory.map(enrichInventoryItem); // 7 items, pageSize = 6

    render(
      <InventoryTable
        items={enriched}
        totalCount={enriched.length}
        categories={INVENTORY_CATEGORIES}
        search=""
        setSearch={vi.fn()}
        categoryFilter="All"
        setCategoryFilter={vi.fn()}
        statusFilter="All"
        setStatusFilter={vi.fn()}
        sortBy="updated_desc"
        setSortBy={vi.fn()}
        loading={false}
        onViewItem={vi.fn()}
        onEditItem={vi.fn()}
      />
    );

    // 7th item (unitPrice 2500) is initially on page 2
    expect(screen.queryByText('Cat6A Patch Bundle')).not.toBeInTheDocument();

    // Sort by Unit Price ascending across all 7 items
    await user.click(screen.getByRole('button', { name: /unit price/i }));
    expect(screen.getByText('Cat6A Patch Bundle')).toBeInTheDocument();
  });

  it('keeps InventoryDetailModal open and displays actionable error when deletion fails', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockRejectedValue(new Error('Database constraint blocked deletion.'));
    const onClose = vi.fn();

    render(
      <InventoryDetailModal
        item={enrichInventoryItem(testInventory[0])}
        isOpen
        onClose={onClose}
        onEdit={vi.fn()}
        onDelete={onDelete}
      />
    );

    await user.click(screen.getByRole('button', { name: /delete item/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Database constraint blocked deletion.');
    expect(onClose).not.toHaveBeenCalled();
  });
});
