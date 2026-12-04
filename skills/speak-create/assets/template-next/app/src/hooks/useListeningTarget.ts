import { useSearchParams } from 'react-router-dom';
import { parseListeningTarget, type ListeningTarget } from '../lib/listeningTargets';

export function useListeningTarget() {
  const [params, setParams] = useSearchParams();
  const target = parseListeningTarget(params.get('source'));
  const setTarget = (next: ListeningTarget) => {
    const query = new URLSearchParams(params);
    query.set('source', next);
    setParams(query, { replace: true });
  };
  return { target, setTarget };
}
