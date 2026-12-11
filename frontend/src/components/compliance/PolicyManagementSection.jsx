import { useMemo, useState } from 'react';
import { BookOpen, Eye, Search } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import Modal from '../common/Modal';
import { SelectInput, TextInput } from '../common/FormControls';
import { EmptyState } from '../common/StateFeedback';
import { POLICY_CATEGORIES } from '../../data/complianceData';
import { getStatusVariant } from '../../utils/formatters';

export default function PolicyManagementSection({ policies }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedPolicy, setSelectedPolicy] = useState(null);

  const filteredPolicies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return policies.filter((p) => {
      const matchesSearch =
        !q ||
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.ruleThreshold.toLowerCase().includes(q);
      const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
      const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [policies, search, categoryFilter, statusFilter]);

  return (
    <>
      <Card>
        <CardHeader
          title="Procurement Policy Management"
          subtitle={`Showing ${filteredPolicies.length} of ${policies.length} corporate procurement policies (demo)`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {['All', 'Active', 'Inactive'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === st
                      ? 'bg-[#1E1B4B] text-white'
                      : 'border border-[#E4E6F1] bg-white text-slate-600 hover:bg-[#F3F0FF]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          }
        />

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 border-b border-[#EDF3FA] bg-[#FAF9FD] px-6 py-3.5">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <TextInput
              placeholder="Search policy ID, name, rule..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 py-2 text-xs"
            />
          </div>

          <SelectInput
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full sm:w-64 py-2 text-xs"
            aria-label="Filter policies by category"
          >
            <option value="All">All Policy Categories</option>
            {POLICY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </SelectInput>
        </div>

        {filteredPolicies.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No policies match your filters"
            description="Adjust your search query, category, or status filter."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2">
            {filteredPolicies.map((pol) => (
              <div
                key={pol.id}
                onClick={() => setSelectedPolicy(pol)}
                className="flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E5EFFA] bg-[#FAF9FD] p-5 transition hover:border-[#DDD6FE] hover:bg-white hover:shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#5B21B6]">{pol.id}</span>
                      <span className="rounded-full border border-[#E4E6F1] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#1E1B4B]">
                        {pol.category}
                      </span>
                    </div>
                    <Badge variant={getStatusVariant(pol.status)} dot>
                      {pol.status}
                    </Badge>
                  </div>

                  <h4 className="font-display text-sm font-bold text-[#1E1B4B]">{pol.name}</h4>
                  <p className="text-xs leading-relaxed text-slate-600">{pol.description}</p>
                </div>

                <div className="mt-4 space-y-2 border-t border-[#ECEEF6] pt-3 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Rule / Threshold:</span>
                    <span className="font-semibold text-[#0F766E] text-right">{pol.ruleThreshold}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">
                      {pol.applicableDepartment} • Updated {pol.lastUpdated}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#5B21B6]">
                      <Eye className="h-3 w-3" /> Details
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Policy Details Modal */}
      <Modal
        isOpen={Boolean(selectedPolicy)}
        onClose={() => setSelectedPolicy(null)}
        title={selectedPolicy ? `${selectedPolicy.id} — ${selectedPolicy.name}` : ''}
        subtitle={selectedPolicy ? `${selectedPolicy.category} • ${selectedPolicy.applicableDepartment}` : ''}
      >
        {selectedPolicy && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-2xl border border-[#E6E8F2] bg-[#F9F8FC] p-4">
              <div>
                <span className="block text-[10px] font-semibold uppercase text-slate-400">Rule / Threshold</span>
                <span className="font-bold text-[#0F766E]">{selectedPolicy.ruleThreshold}</span>
              </div>
              <Badge variant={getStatusVariant(selectedPolicy.status)} dot>
                {selectedPolicy.status}
              </Badge>
            </div>
            <div className="rounded-2xl border border-[#ECEEF6] bg-white p-4">
              <p className="font-bold text-[#1E1B4B]">Policy Description</p>
              <p className="mt-1.5 leading-relaxed text-slate-600">{selectedPolicy.description}</p>
            </div>
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Scope: {selectedPolicy.applicableDepartment}</span>
              <span className="font-mono">Last Updated: {selectedPolicy.lastUpdated}</span>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
