import { getApiBase, getApiKey } from './fetchGuard';
import type { SSEEvent } from './types';

export class SSEClient {
  private eventSource: EventSource | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectDelay = 1000;
  private maxReconnectDelay = 30000;
  private onEvent: (event: SSEEvent) => void;
  private onError: (error: Event) => void;

  constructor(
    onEvent: (event: SSEEvent) => void,
    onError: (error: Event) => void = () => {}
  ) {
    this.onEvent = onEvent;
    this.onError = onError;
  }

  connect() {
    const base = getApiBase();
    const key = getApiKey();
    
    // For browser EventSource, we can't set Authorization headers directly
    // So we'll use a query parameter as a fallback
    const url = `${base}/events?token=${encodeURIComponent(key)}`;
    
    try {
      this.eventSource = new EventSource(url);

      this.eventSource.onopen = () => {
        console.log('SSE connected');
        this.reconnectDelay = 1000; // Reset delay on successful connection
        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = null;
        }
      };

      this.eventSource.addEventListener('milestone', (event) => {
        try {
          const data = JSON.parse(event.data);
          this.onEvent({
            type: 'milestone',
            data,
            timestamp: Date.now(),
          });
        } catch (error) {
          console.error('Failed to parse milestone event:', error);
        }
      });

      this.eventSource.addEventListener('proxy', (event) => {
        try {
          const data = JSON.parse(event.data);
          this.onEvent({
            type: 'proxy',
            data,
            timestamp: Date.now(),
          });
        } catch (error) {
          console.error('Failed to parse proxy event:', error);
        }
      });

      this.eventSource.onerror = (error) => {
        console.error('SSE error:', error);
        this.onError(error);
        this.scheduleReconnect();
      };
    } catch (error) {
      console.error('Failed to create EventSource:', error);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) {
      return; // Already scheduled
    }

    this.disconnect();
    
    this.reconnectTimer = setTimeout(() => {
      console.log(`Reconnecting SSE in ${this.reconnectDelay}ms...`);
      this.connect();
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, this.maxReconnectDelay);
    }, this.reconnectDelay);
  }

  disconnect() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  isConnected(): boolean {
    return this.eventSource?.readyState === EventSource.OPEN;
  }
}