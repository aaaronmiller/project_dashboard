// WebSocket client for live project monitoring
import { writable } from 'svelte/store';
import type { Project } from '../../../lib/types';

const WS_URL = import.meta.env.VITE_WS_URL || `ws://${window.location.hostname}:${window.location.port}/ws`;

export interface LiveUpdate {
  type: 'status_update' | 'connected' | 'disconnected' | 'error';
  projectPath?: string;
  project?: Project;
  timestamp: number;
  message?: string;
}

export const liveStore = writable<{
  connected: boolean;
  lastUpdate: LiveUpdate | null;
  updates: LiveUpdate[];
  wsUrl: string;
}>({
  connected: false,
  lastUpdate: null,
  updates: [],
  wsUrl: WS_URL
});

let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
const MAX_UPDATES = 100;

function connect() {
  if (ws && ws.readyState <= WebSocket.OPEN) return;

  try {
    ws = new WebSocket(WS_URL);
  } catch {
    // WebSocket not supported, fall back to polling
    liveStore.update(s => ({ ...s, connected: false, wsUrl: 'polling' }));
    return;
  }

  ws.onopen = () => {
    liveStore.update(s => ({ ...s, connected: true }));
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      const update: LiveUpdate = {
        type: data.type || 'status_update',
        projectPath: data.projectPath,
        project: data.project,
        timestamp: data.timestamp || Date.now()
      };
      liveStore.update(s => {
        const updates = [update, ...s.updates].slice(0, MAX_UPDATES);
        return { ...s, connected: true, lastUpdate: update, updates };
      });
    } catch {
      // Ignore parse errors
    }
  };

  ws.onclose = () => {
    liveStore.update(s => ({ ...s, connected: false }));
    // Reconnect after 3s
    reconnectTimer = setTimeout(connect, 3000);
  };

  ws.onerror = () => {
    liveStore.update(s => ({ ...s, connected: false }));
  };
}

export function startLiveUpdates() {
  connect();
}

export function stopLiveUpdates() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (ws) {
    ws.close();
    ws = null;
  }
  liveStore.set({ connected: false, lastUpdate: null, updates: [], wsUrl: WS_URL });
}

export function watchProject(path: string, name: string) {
  fetch('/api/monitor/watch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, name })
  }).catch(() => {});
}

export function unwatchProject(path: string) {
  fetch('/api/monitor/unwatch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path })
  }).catch(() => {});
}
