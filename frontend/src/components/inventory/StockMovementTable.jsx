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
      key: 'productName',
      label: 'Movement & Product',
      sortable: true,
      render: (row) => (
        <div className="min-w-[160px]">
          <span className="font-mono text-[11px] font-bold text-[#5B21B6]">{row.id}</span>
          <p className="font-semibold text-[#1E1B4B]">{row.productName}</p>
          <p className="font-mono text-[11px] text-slate-400">{row.sku}</p>
        </div>
      ),
    },
    {
      key: 'movementType',
      label: 'Type',
      sortable: true,
      render: (row) => (
        <Badge variant={getStatusVariant(row.movementType)} dot>
          {row.movementType}
        </Badge>
      ),
    },
    {
      key: 'quantity',
      label: 'Stock Change',
      align: 'right',
      sortable: true,
      sortValue: (row) => Number(row.quantity) || 0,
      render: (row) => (
        <div className="whitespace-nowrap tabular-nums">
          <p className="font-bold text-[#1E1B4B]">
            {row.quantity} <span className="text-[11px] font-medium text-[#0F766E]">→ {row.updatedStock}</span>
          </p>
          <p className="text-[11px] text-slate-400">Prev {row.previousStock}</p>
        </div>
      ),
    },
    {
      key: 'date',
      label: 'Date',
      sortable: true,
      render: (row) => <span className="whitespace-nowrap font-mono text-xs text-slate-600">{row.date}</span>,
    },
    {
      key: 'reference',
      label: 'Reference',
      render: (row) => <span className="text-xs text-slate-600">{row.reference}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#DDD6FE] bg-[#F3F0FF]/70 px-4 py-3 text-xs text-[#1E1B4B]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#5B21B6]" />
        <span>
          <strong>Session stock updates:</strong> These entries reflect inventory edits made in this browser session.
          Inventory balances are saved in the database; movement history is not persisted yet.
        </span>
      </div>

      <Card className="overflow-hidden">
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
                className="text-xs font-semibold text-[#5B21B6] hover:underline"
              >
                Reset Filters
              </button>
            )
          }
        />

        <div className="flex flex-wrap items-center gap-3 border-b border-[#ECEEF6] bg-[#FAF9FD] px-4 py-3.5 sm:px-6">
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

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>From:</span>
            <TextInput
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-36 py-2 text-xs sm:w-40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>To:</span>
            <TextInput
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-36 py-2 text-xs sm:w-40"
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={filteredMovements}
          emptyTitle="No stock movements match these filters"
          emptyDescription="Adjust the movement type or date range to inspect ledger history."
          ariaLabel="Stock movement history"
        />
      </Card>
    </div>
  );
}
