import { useProcurement } from '../context/ProcurementContext';

export function useWorkflowHistory() {
  const { workflows, workflowsLoading, workflowsError, loadWorkflows } = useProcurement();
  return {
    workflows,
    loading: workflowsLoading,
    error: workflowsError,
    load: loadWorkflows,
  };
}
