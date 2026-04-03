
Hermes_Lives
Aye, I found the precious cargo from the April 2nd session logs. Them two critical features that're blockin' the dashboard from sailin' full steam. Let me give ye the exhaustive technical breakdown ye requested — none of that landlubber summary nonsense, I'll give ye the full blueprint.

---

Feature 1: Live Git Comparison & Continuous Monitoring

Core Problem
The current dashboard uses a manual, request-response model: user clicks Scan → backend runs git status on all repos → returns snapshot. This is static. If you're workin' across multiple machines, you need to know immediately when a repo's ahead/behind status changes — not 10 minutes after you click a button.

Technical Architecture: WebSocket + File System Watcher + Background Polling

1.1 Backend Implementation (Hono)

We need a three-tier monitoring system:

┌─────────────────┐
│   File Watcher  │  watches .git/refs/heads/* and .git/refs/remotes/origin/*
│   (chokidar)    │  → emits events → triggers immediate status recompute
└────────┬────────┘
         │
         ├──────────────────┐
         │                  │
    ┌────▼────┐       ┌────▼────┐
    │   SSE   │       │ REST    │
    │ Broadcast│      │ Endpoint│
    └────┬────┘       └────┬────┘
         │                  │
         └────────┬─────────┘
                  │
           ┌──────▼──────┐
           │   Frontend  │
           │   Store     │
           └─────────────┘


Three Data Freshness Tiers:
1. Instant (<100ms): File watcher detects actual Git ref changes
2. Fast (2s): Background poller runs git rev-parse HEAD and compares to cached value
3. Slow (30s): Full getGitStatus() scan for all monitored repos

1.2 Server-Side Implementation

New files:
- src/server/monitor/MonitorService.ts — singleton that tracks active scans
- src/server/monitor/RepoWatcher.ts — wraps chokidar for .git changes
- src/server/wsServer.ts — WebSocket server for push updates

Implementation specifics:

// src/server/monitor/MonitorService.ts
export class MonitorService {
  private watchedPaths = new Map<string, WatchedRepo>();
  private wsClients = new Set<WebSocket>();
  
  async watchProject(projectPath: string, projectName: string) {
    // Stop if already watching
    if (this.watchedPaths.has(projectPath)) return;
    
    const watcher = new RepoWatcher(projectPath);
    watcher.on('change', async (type: 'ref' | 'file' | 'config') => {
      // Recompute quick status (no full scan)
      const quickStatus = await this.getQuickStatus(projectPath);
      this.broadcastToClients({
        type: 'status_update',
        projectPath,
        projectName,
        status: quickStatus,
        timestamp: Date.now()
      });
    });
    
    this.watchedPaths.set(projectPath, {
      path: projectPath,
      name: projectName,
      watcher,
      lastFullStatus: null as Project | null,
      lastQuickStatus: null as PartialGitStatus | null,
      addedAt: Date.now()
    });
  }
  
  private async getQuickStatus(repoPath: string): Promise<PartialGitStatus> {
    // Much faster than full getGitStatus():
    // - git rev-parse HEAD (current commit hash)
    // - git symbolic-ref HEAD (current branch)
    // - git for-each-ref --count=... for ahead/behind (cached)
    // Returns: { currentBranch, currentCommit, aheadCount, behindCount, timestamp }
  }
  
  broadcastToClients(message: any) {
    for (const ws of this.wsClients) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
      }
    }
  }
}


SSE Fallback (for clients that can't use WebSockets): (1/4)

// GET /api/monitor/stream?projects=/path1,/path2
app.get('/api/monitor/stream', async (c) => {
  const paths = c.req.query('projects')?.split(',') || [];
  const stream = new ReadableStream({
    async start(controller) {
      // Send initial full status for all requested paths
      for (const path of paths) {
        const status = await getGitStatus(path);
        controller.enqueue(encoder.encode(
          JSON.stringify({ type: 'initial', path, status }) + '\n'
        ));
      }
      // Keep connection open; Hono app will push events via monitorService
    }
  });
  return c.body(stream);
});


1.3 Frontend Implementation (Svelte 5)

New store:
// src/frontend/src/lib/stores/liveStatus.svelte.ts
export interface LiveProject extends Project {
  _live: boolean;
  lastUpdate: number;
  _pendingUpdates: number;
}

export const liveStatus = writable<Map<string, LiveProject>>(new Map());

export async function enableLiveUpdates(projectPaths: string[]) {
  // Connect to WebSocket or SSE
  const ws = new WebSocket(`ws://localhost:3000/monitor/ws?projects=${projectPaths.join(',')}`);
  
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.type === 'status_update') {
      liveStatus.update(map => {
        const existing = map.get(data.projectPath);
        if (existing) {
          return new Map(map.set(data.projectPath, {
            ...existing,
            ...data.status,
            _live: true,
            lastUpdate: Date.now()
          }));
        }
        return map;
      });
    }
  };
  
  // Heartbeat: if we haven't received updates in 60s, mark as _live: false
  setInterval(() => {
    liveStatus.update(map => {
      const now = Date.now();
      for (const [path, proj] of map) {
        if (now - proj.lastUpdate > 60000) {
          map.set(path, { ...proj, _live: false });
        }
      }
      return map;
    });
  }, 30000);
}


UI Visual Cues:
- Pulsing green left border (2s cycle) when _live === true
- Greyed out when _live === false (stale > 60s)
- Small dot indicator with tooltip "Last updated: 3s ago"
- Status badge updates in-place without full card re-render

Performance constraints:
- Limit to 10-20 watched repos max (file watcher limits)
- For >20 repos, fall back to polling interval (30s) instead of file watcher
- Debounce rapid updates (multiple chokidar events in 500ms window) into single broadcast

1.4 Data Model Extensions

Add to Project type:
interface Project {
  // existing fields...
  _live?: boolean;           // real-time indicator
  lastUpdate?: number;       // timestamp of last status refresh
  _pendingUpdates?: number;  // counter for visual feedback during batch updates
}


---

Feature 2: CLI Session Histories & Pointer Registry

Core Problem
When you're workin' across multiple AI agents (Claude Code, Hermes, Qwen, Codex, OpenClaw), each stores its session logs in different formats and locations. You need to:
- See a unified timeline of all agent activity
- Identify which sessions relate to which projects
- Resume or "rehydrate" a past session with its full context

This is not about the dashboard's own usage — it's about surfacing the agent ecosystem's memory across all CLI tools.

Technical Architecture: Unified Session Index + Pointer Registry

2.1 Session Discovery: Multiple Adapter Pattern

Each agent stores sessions differently:

| Agent | Session Store | Format |
|-------|--------------|--------|
| Claude Code | ~/.claude/ | JSONL logs, sessions/ directory |
| Hermes | ~/.hermes/ | SQLite DB (sessions.db) + JSON files |
| Qwen | ~/.qwen/ | Directory per session with messages.json |
| Codex | ~/.codex/ | PostgreSQL? (need verification) |
| OpenClaw | ~/.openclaw/ | YAML task definitions + logs |

Adapter Interface: (2/4)
Hermes_Lives
interface SessionAdapter {
  name: string;
  discover(basePath: string): Promise<DiscoveredSession[]>;
  getDetails(sessionId: string): Promise<SessionDetails>;
  getMessages(sessionId: string): Promise<Message[]>;  // for context restoration
  resume(sessionId: string, agent: string): Promise<ResumeResult>;
}

interface DiscoveredSession {
  id: string;             // unique within adapter
  agent: string;          // which agent created it
  startTime: Date;
  endTime?: Date;
  project?: string;       // detected project path
  summary?: string;       // auto-generated or from metadata
  messageCount: number;
  tokenCount?: number;
}


Implementation plan:
- Create src/server/monitor/SessionRegistry.ts
- Implement adapters:
- ClaudeAdapter (reads ~/.claude/sessions/*.jsonl)
- HermesAdapter (queries ~/.hermes/sessions.db)
- QwenAdapter (scans ~/.qwen/)
- Run adapters on-demand (lazy load) and cache results in memory + Redis (optional)

2.2 Pointer Registry (the "Resume" Mechanism)

When you want to "resume" a session, the dashboard needs to:
1. Identify which agent CLI to invoke
2. Provide the session ID and initial context
3. The agent's CLI must accept a --resume <sessionId> flag

The Problem: Most CLIs don't have resume functionality built-in.

Solution: For agents that don't support resume, we emulate it:
async function resumeSession(session: DiscoveredSession): Promise<ResumeResult> {
  const adapter = getAdapter(session.agent);
  const details = await adapter.getDetails(session.id);
  const messages = await adapter.getMessages(session.id);
  
  // Package into a "pointer file" the agent can read
  const pointerFile = `/tmp/resume-${session.id}.json`;
  await writeFile(pointerFile, JSON.stringify({
    sessionId: session.id,
    originalAgent: session.agent,
    project: session.project,
    lastMessages: messages.slice(-50),  // last 50 messages for context
    timestamp: Date.now()
  }));
  
  // Spawn the agent with special flag
  const cmd = await getAgentCommand(session.agent);
  const result = await Bun.spawn({
    cmd: [cmd, '--resume-pointer', pointerFile],
    // ... attach PTY for interactive?
  });
  
  return { success: true, processId: result.pid };
}


Pointer File Schema:
{
  "sessionId": "claude-20260402-123456",
  "agent": "claude",
  "project": "/home/cheta/code/project_x",
  "initialContext": {
    "lastMessages": [...],
    "workingDirectory": "/home/cheta/code/project_x",
    "environment": { "PATH": "...", "NODE_ENV": "..." }
  },
  "resumeStrategy": "inject_initial_context" | "attach_to_existing"
}


2.3 Frontend Visualization

Session Timeline View:
- Master timeline: All sessions across all agents, chronological
- Grouped by project: Collapsible sections for each project path
- Agent badges: Color-coded icons (Claude=blue, Hermes=green, Qwen=orange)
- Duration bars: Visual bar from start to end, width ~2px per minute
- Activity markers: Dots at commit/push/compile events

Filters:
- By agent (multi-select)
- By project (search + checkboxes)
- By date range (calendar picker)
- By outcome (success/failure/timeout)

Session Card (click to expand):
┌─────────────────────────────────────┐
│ Claude Code • 2h 15m • 4,203 tokens │
│ /home/cheta/code/project_dashboard   │
│ Status: ✅ Completed                │
│                                     │
│ Last activity: "Fixed deployment bug" │
│ Commands executed: 12               │
│                                     │
│ [Resume] [View Details] [Export]   │
└─────────────────────────────────────┘


Resume Flow:
1. Click "Resume" on a session card
2. Modal: "Which agent should handle this?" (if agent can't resume itself, offer alternatives)
3. Click "Launch" → New terminal window/panel opens with agent + session context
4. Dashboard shows "Resumed at 14:32" in timeline

2.4 Data Storage

Index database (SQLite at ~/.hermes/session_index.db): (3/4)


CREATE TABLE sessions (
  uuid TEXT PRIMARY KEY,
  agent TEXT NOT NULL,
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP,
  project_path TEXT,
  summary TEXT,
  message_count INTEGER,
  token_count INTEGER,
  status TEXT CHECK(status IN ('running', 'completed', 'failed', 'abandoned')),
  pointer_file TEXT
);

CREATE TABLE messages (
  uuid TEXT,
  session_uuid TEXT REFERENCES sessions(uuid),
  role TEXT CHECK(role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  timestamp TIMESTAMP NOT NULL,
  token_count INTEGER
);


Sync strategy:
- Background job runs every 6h to scan all agent session dirs
- Compute hashes to detect new sessions
- Insert new sessions into index (dedup by agent+session_id)
- Touch pointer files periodically for "active" sessions

---

Implementation Priority & Roadmap

Given your desire to push forward with the dashboard's integration:

Phase A: Foundation (Week 1)
1. Add chokidar dependency to package.json
2. Implement MonitorService singleton with WebSocket support
3. Add SSE endpoint /api/monitor/stream
4. Basic frontend: WebSocket connection + _live indicator
5. Add "Live Mode" toggle in UI (default: OFF for performance)

Deliverable: Manual toggle that shows pulsing border when enabled

Phase B: Session Registry (Week 2)
1. Build Claude adapter (easiest, JSONL format)
2. Build Hermes adapter (SQLite)
3. Create session timeline UI component
4. Implement session card with resume button (for Claude only initially)
5. Write pointer file schema + test with Claude CLI

Deliverable: Can browse Claude/Hermes sessions and resume Claude sessions

Phase C: Polish & Integration (Week 3)
1. Add Qwen adapter
2. Implement session grouping by project
3. Add filters and search
4. Performance: limit timeline to 1000 sessions max, virtual scrolling
5. Lazy-load message history on demand
6. Add export button (JSON, Markdown)
xport button (JSON, Markdown)

Phase D: Advanced Features (Week 4)
1. Smart suggestions: "You have 3 incomplete sessions on project X"
2. Cross-agent context injection: merge last 5 messages from previous agent into new agent
3. Analytics dashboard: most-used agents, token burn rate, session completion rate

---

Critical Constraints & Gotchas

Live Updates:
- File watcher on .git/refs/heads/* will trigger on every commit (expected)
- Need debouncing: 200ms delay before broadcasting to avoid spam
- On network filesystems (NFS), chokidar may be unreliable → fall back to polling

Session Registry:
- Security: Pointer files contain session history (tokens possibly). Store in temp dir, delete after spawn.
- Privacy: Don't index sessions marked "private" if such metadata exists.
- Scale: If you have 5000+ sessions, UI needs virtualization; index with SQLite LIMIT 1000 OFFSET.

Integration with mem2 Bridge:
The mem2 project (40-80h) is the memory bridge that would allow agents to share context natively. Without it, our "resume" is just injecting the message history into the new agent's prompt — not a true state restoration. That's acceptable for now, but keep the pointer system modular so it can connect to mem2 later.

---

What Needs to Be Done First

Looking at your tasks.md (which is 100% complete for original US1-3), these two features are completely new — no tasks exist for them yet.

My recommendation: Start with Feature 1 (Live Git Updates) because:
- It's self-contained in the dashboard codebase
- No dependencies on external agents
- Gives immediate visual feedback that makes the dashboard feel "alive"
- Only ~2-3 days of work for a functional MVP

Feature 2 (Session Histories) touches many external systems and is riskier. But if you're dead-set on having both, they can be parallelized (different developer agents).

---