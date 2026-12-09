import { useCallback, useEffect, useState } from 'react';
import { fetchWorkflowHistory } from '../services/procurementApi';

export function useWorkflowHistory() {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const load = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchWorkflowHistory()
      .then((rows) => { if (active) setWorkflows(rows); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);

  return { workflows, loading, error, load };
}
