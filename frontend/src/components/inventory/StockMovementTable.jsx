import { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput, TextInput } from '../common/FormControls';
import { MOVEMENT_TYPES } from '../../data/stockMovementData';
import { getStatusVariant } from '../../utils/formatters';

export default function StockMovementTable({ movements }) {
  const [typeFilter, setTypeFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      const matchesType = typeFilter === 'All' || m.movementType === typeFilter;
      const matchesFrom = !fromDate || m.date >= fromDate;
      const matchesTo = !toDate || m.date <= toDate;
      return matchesType && matchesFrom && matchesTo;
    });
  }, [movements, typeFilter, fromDate, toDate]);

  const columns = [
    {
      key: 'id',
      label: 'Movement ID',
      render: (row) => <span className="font-mono text-xs font-bold text-[#2DD4BF]">{row.id}</span>,
    },
    {
      key: 'productName',
      label: 'Product',
      render: (row) => (
        <div>
          <p className="font-semibold text-white">{row.productName}</p>
          <p className="font-mono text-[11px] text-slate-400">{row.sku}</p>
        </div>
      ),
    },
    {
      key: 'movementType',
      label: 'Movement Type',
      render: (row) => (
        <Badge variant={getStatusVariant(row.movementType)} dot>
          {row.movementType}
        </Badge>
      ),
    },
    {
      key: 'quantity',
      label: 'Qty',
      align: 'right',
      render: (row) => <span className="font-bold text-white tabular-nums">{row.quantity}</span>,
    },
    {
      key: 'previousStock',
      label: 'Previous Stock',
      align: 'right',
      render: (row) => <span className="tabular-nums text-slate-400">{row.previousStock}</span>,
    },
    {
      key: 'updatedStock',
      label: 'Updated Stock',
      align: 'right',
      render: (row) => <span className="font-bold text-[#2DD4BF] tabular-nums">{row.updatedStock}</span>,
    },
    {
      key: 'date',
      label: 'Date',
      render: (row) => <span className="font-mono text-xs text-slate-400">{row.date}</span>,
    },
    {
      key: 'reference',
      label: 'Reference / Reason',
      render: (row) => <span className="text-xs text-slate-300">{row.reference}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-4 py-3 text-xs text-slate-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2DD4BF]" />
        <span>
          <strong className="text-white">Session stock updates:</strong> These entries reflect inventory edits made in this browser session.
          Inventory balances are saved in the database; movement history is not persisted yet.
        </span>
      </div>

      <Card>
        <CardHeader
          title="Stock Movement History"
          subtitle={`Showing ${filteredMovements.length} of ${movements.length} movement event(s)`}
          action={
            (typeFilter !== 'All' || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('All');
                  setFromDate('');
                  setToDate('');
                }}
                className="text-xs font-semibold text-[#2DD4BF] hover:underline"
              >
                Reset Filters
              </button>
            )
          }
        />

        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] bg-[#06070A]/50 px-6 py-3.5">
          <SelectInput
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full py-2 text-xs sm:w-52"
            aria-label="Filter by movement type"
          >
            <option value="All">All Movement Types</option>
            {MOVEMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </SelectInput>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>From:</span>
            <TextInput
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-40 py-2 text-xs"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>To:</span>
            <TextInput
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-40 py-2 text-xs"
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={filteredMovements}
          emptyTitle="No stock movements match these filters"
          emptyDescription="Adjust the movement type or date range, or edit an inventory item to log a movement."
        />
      </Card>
    </div>
  );
}
