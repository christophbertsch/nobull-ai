import { useEffect, useRef } from 'react';
import { useAuthStore, useEventsStore, useMilestonesStore, useProxyStore } from '../state/store';
import { SSEClient } from '../lib/sse';

export default function EventStream() {
  const { apiKey } = useAuthStore();
  const { addEvent } = useEventsStore();
  const { updateMilestone } = useMilestonesStore();
  const { setLastResponse } = useProxyStore();
  const sseClientRef = useRef<SSEClient | null>(null);

  useEffect(() => {
    if (!apiKey) return;

    const handleEvent = (event: any) => {
      addEvent(event);

      if (event.type === 'milestone' && event.data) {
        updateMilestone(event.data.id, event.data);
      }

      if (event.type === 'proxy' && event.data) {
        setLastResponse(event.data);
      }
    };

    const handleError = (error: Event) => {
      console.error('SSE connection error:', error);
    };

    sseClientRef.current = new SSEClient(handleEvent, handleError);
    sseClientRef.current.connect();

    return () => {
      sseClientRef.current?.disconnect();
    };
  }, [apiKey, addEvent, updateMilestone, setLastResponse]);

  return null;
}