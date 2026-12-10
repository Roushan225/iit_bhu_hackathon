import { describe, expect, it } from 'vitest';
import { buildAgentTopology } from './WorkflowGraph';
import { testWorkflows } from '../../test/fixtures';

describe('WorkflowGraph topology', () => {
  it('renders idle state with explicit edge handles when no result is loaded', () => {
    const { nodes, edges } = buildAgentTopology(null, false);
    expect(nodes).toHaveLength(7);
    expect(nodes.every((n) => n.data.state === 'idle')).toBe(true);

    const recoveryEdge = edges.find((e) => e.id === 'e-rec-orch');
    expect(recoveryEdge?.sourceHandle).toBe('bottom-source');
    expect(recoveryEdge?.targetHandle).toBe('bottom-target');
  });

  it('sets running state when evaluation is in progress', () => {
    const { nodes } = buildAgentTopology(null, true);
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n.data.state]));
    expect(byId.orchestrator).toBe('running');
    expect(byId.inventory).toBe('running');
    expect(byId.vendor_research).toBe('running');
    expect(byId.finance).toBe('running');
    expect(byId.compliance).toBe('running');
  });

  it('maps awaiting_human_approval, mock_purchase_order_created, specialist_failure, and recovery states', () => {
    const pendingGraph = buildAgentTopology(testWorkflows[0].response, false);
    const pendingById = Object.fromEntries(pendingGraph.nodes.map((n) => [n.id, n.data.state]));
    expect(pendingById.human_approval).toBe('approval');
    expect(pendingById.finance).toBe('completed');
    expect(pendingById.compliance).toBe('completed');

    const poGraph = buildAgentTopology(testWorkflows[1].response, false);
    const poById = Object.fromEntries(poGraph.nodes.map((n) => [n.id, n.data.state]));
    expect(poById.human_approval).toBe('completed');
    expect(poById.compliance).toBe('blocked');

    const recoveryGraph = buildAgentTopology(
      {
        workflow_status: 'awaiting_supplier_quotes',
        intake_status: 'ready',
        inventory: { status: 'unavailable', message: 'Missing' },
        missing_requirements: ['inventory_confirmation', 'supplier_quotes'],
        pending_candidates: [],
      },
      false
    );
    const recById = Object.fromEntries(recoveryGraph.nodes.map((n) => [n.id, n.data.state]));
    expect(recById.recovery).toBe('recovery');
    expect(recById.inventory).toBe('blocked');
    expect(recById.vendor_research).toBe('blocked');

    const failedGraph = buildAgentTopology({ workflow_status: 'specialist_failure', intake_status: 'ready' }, false);
    const failById = Object.fromEntries(failedGraph.nodes.map((n) => [n.id, n.data.state]));
    expect(failById.orchestrator).toBe('failed');
  });
});
