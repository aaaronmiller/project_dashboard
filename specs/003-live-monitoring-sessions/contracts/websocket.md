# WebSocket Contract: Live Status Updates

**Version**: 1.0.0
**Endpoint**: `ws://localhost:{port}/ws`

## Connection

Client connects to `/ws` via standard WebSocket upgrade. No authentication required (single-user local dashboard).

## Server → Client Messages

### `status_update`

Pushed when a watched repository's git status changes (detected via file watcher or poll).

```json
{
  "type": "status_update",
  "projectPath": "/home/cheta/code/project_dashboard",
  "project": {
    "name": "project_dashboard",
    "fullPath": "/home/cheta/code/project_dashboard",
    "statusLabel": "DIRTY",
    "gitStatus": {
      "currentBranch": "003-live-monitoring-sessions",
      "aheadCount": 2,
      "behindCount": 0,
      "trackedChanges": 3,
      "untrackedCount": 1,
      "hasConflicts": false,
      "hasRemote": true
    },
    "isGitRepo": true,
    "lastModified": "2026-04-03T09:58:00.000Z",
    "folderSize": 52428800
  },
  "timestamp": 1712138400000
}
```

### `connected` (SSE equivalent)

Sent on initial WebSocket connection confirmation.

```json
{
  "type": "connected",
  "clientId": "1712138400000"
}
```

## Client → Server Messages

None required — monitoring is server-driven. Clients subscribe to updates by connecting. Watch/unwatch is handled via REST endpoints (`POST /api/monitor/watch`, `POST /api/monitor/unwatch`).

## Error Handling

- **Connection dropped**: Client auto-reconnects after 3s
- **Invalid message**: Server logs warning, no response sent
- **Server restart**: All clients reconnect automatically via frontend store

## Performance

- **Message frequency**: Max 1 update per repo per 200ms (debounced)
- **Message size**: ~500-2000 bytes per `status_update` (full Project object)
- **Max clients**: Designed for 1-3 simultaneous dashboard tabs
- **Max watched repos**: 20 via file watcher, unlimited via polling fallback
