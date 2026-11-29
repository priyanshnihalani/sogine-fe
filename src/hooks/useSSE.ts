import { useEffect, useRef } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

type SSECallback = (event: string, data: any) => void;

/**
 * Hook to subscribe to the global SSE event stream (Dashboard & platform-wide updates)
 */
export function useGlobalSSE(onEvent: SSECallback): void {
  const savedCallback = useRef<SSECallback>(onEvent);

  useEffect(() => {
    savedCallback.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource(`${API_BASE}/events`);

      // 1. Listen for new runs detected by webhooks
      eventSource.addEventListener('run_detected', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          savedCallback.current('run_detected', data);
        } catch (err) {
          console.error('[SSE] Failed to parse run_detected payload:', err);
        }
      });

      // 2. Listen for run updates (step changes, completions)
      eventSource.addEventListener('run_updated', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          savedCallback.current('run_updated', data);
        } catch (err) {
          console.error('[SSE] Failed to parse run_updated payload:', err);
        }
      });

      // 3. Listen for run dismissals
      eventSource.addEventListener('run_dismissed', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          savedCallback.current('run_dismissed', data);
        } catch (err) {
          console.error('[SSE] Failed to parse run_dismissed payload:', err);
        }
      });

      // 4. Handle errors / offline backend
      eventSource.onerror = (err) => {
        console.warn('[SSE] Global stream connection error (will auto-retry):', err);
      };
    } catch (err) {
      console.warn('[SSE] Could not initialize global EventSource:', err);
    }

    // Cleanup: close connection on component unmount
    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, []);
}

/**
 * Hook to subscribe to a specific run's live telemetry (Run Detail Page)
 */
export function useRunSSE(runId: string | undefined, onEvent: SSECallback): void {
  const savedCallback = useRef<SSECallback>(onEvent);

  useEffect(() => {
    savedCallback.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!runId) return;

    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource(`${API_BASE}/runs/${runId}/events`);

      // Listen for step timeline progress & updates
      eventSource.addEventListener('step_progress', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          savedCallback.current('step_progress', data);
        } catch (err) {
          console.error('[SSE] Failed to parse step_progress payload:', err);
        }
      });

      // Listen for general run updates
      eventSource.addEventListener('run_updated', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          savedCallback.current('run_updated', data);
        } catch (err) {
          console.error('[SSE] Failed to parse run_updated payload:', err);
        }
      });

      // Listen for live terminal logs
      eventSource.addEventListener('terminal_log', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          savedCallback.current('terminal_log', data);
        } catch (err) {
          console.error('[SSE] Failed to parse terminal_log payload:', err);
        }
      });

      eventSource.onerror = (err) => {
        console.warn(`[SSE] Run #${runId} stream connection error:`, err);
      };
    } catch (err) {
      console.warn(`[SSE] Could not initialize EventSource for run #${runId}:`, err);
    }

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [runId]);
}