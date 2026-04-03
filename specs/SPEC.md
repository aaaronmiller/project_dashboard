# ProjectRadar v2.0 — Project Operations Center

## Context

The existing project_dashboard is a basic git monitor. It needs to evolve into a full **Project Operations Center** that gives complete visibility into project state, CLI session history, and enables agentic git operations with LLM-driven merging.

**Core Problem:** `git status` says "up to date" but `git pull` reveals commits. The dashboard must always show the true relationship between local and remote.

---

## Core Philosophy: Attention-First

When scanning 50+ projects, you need to see **what needs action** without scrolling. Information must be prioritized:

### Priority Levels (always sorted first)
1. **🔴 ACTION NEEDED** — Conflicts, divergent branches, failed states
2. **🟡 STALE** — No commits in 7+ days, no recent sessions
3. **🟢 CLEAN** — Synced, recent activity
4. **⚪ UNKNOWN** — Not scanned yet, no session data

### Languishing Detection
- No git activity in 7+ days → 🟡 "Languishing (7d)"
- No CLI session in 14+ days → 🟡 "No session (14d)"
- Never opened in IDE → 🟡 "Never touched"

---

## Architecture

### Data Model

```
ProjectRadar/
├── backend/
│   ├── git_engine.ts      # Git operations with truth detection
│   ├── session_indexer.ts # CLI session scanner/indexer
│   └── agent_orchestrator.ts # LLM merge/GitHub workflow triggers
├── src/
│   └── frontend/         # Svelte 5 UI
└── data/
    └── sessions/         # Indexed CLI session metadata
```

### Session Sources

| Tool | Session Location | Detection Pattern |
|------|------------------|-------------------|
| Claude Code | `~/.claude/projects/*/sessions/` | `*.jsonl` |
| Qwen | `~/.qwen/sessions/` | `*.json` |
| OpenCode | `~/.opencode/sessions/` | `*.json` |
| Codex | `~/.codex/sessions/` | `*.json` |

### Session Metadata Schema

```typescript
interface Session {
  id: string;
  tool: 'claude-code' | 'qwen' | 'opencode' | 'codex';
  projectPath: string;
  startedAt: Date;
  endedAt?: Date;
  duration?: number; // seconds
  tokenUsage?: {
    input: number;
    output: number;
    total: number;
  };
  filesModified?: string[];
  artifactsCreated?: string[];
  summary: string;
  transcriptPath?: string;
}
```

---

## Git Truth Engine

### The "Up to Date" Lie

`git status` only compares HEAD to remote tracking branch. It lies when:
- Remote has new commits (need fetch first)
- Local has unpushed commits
- Rebase/cherry-pick state differs

### Solution: Forced Fetch + Comprehensive Comparison

```bash
# Always fetch first to get truth
git fetch --all --prune

# Then compare properly
git rev-list HEAD..origin/main --count  # commits BEHIND
git rev-list origin/main..HEAD --count  # commits AHEAD
git log HEAD..origin/main --oneline     # what we'd pull
git log origin/main..HEAD --oneline     # what we'd push
```

### Status Display States

| State | Display | Color |
|-------|---------|-------|
| Ahead + Behind | "↕ AHEAD 3 / BEHIND 2" | Red |
| Ahead only | "↑ AHEAD 5" | Green |
| Behind only | "↓ BEHIND 7" | Amber |
| Up to date (verified) | "✓ SYNCED" | Green |
| Diverged (needs merge) | "⚡ DIVERGED" | Red |
| No remote | "⊘ NO REMOTE" | Gray |

---

## Features

### F1: Git Project Scanner
- Scan configured folder path for all git repos
- Display per-project:
  - Name, path, last modified
  - Current branch
  - Ahead/behind remote (truth-detected)
  - Untracked files count
  - Node modules size (separate)
  - Last CLI session info

### F2: CLI Session Indexer
- Scan known session directories on startup and via cron
- Index metadata into SQLite
- Display per-project:
  - Most recent session per tool
  - Total sessions count
  - Last session timestamp
- Click to expand: full session details

### F3: Session Detail View
- Full transcript viewer
- File modifications list
- Token usage (if available)
- Duration
- Date/time
- Ability to "replay" or continue session

### F4: Git Operations Panel
- **Push** — Push to current branch
- **Pull** — Pull with rebase option
- **Merge** — Select source branch
- **Force Push** — With confirmation
- **Create PR/MR** — Via gh CLI or GitLab API

### F5: LLM-Driven Merge
- Click "AI Merge" button
- Select LLM provider/model
- System analyzes conflict (if any)
- LLM proposes merge solution
- User approves or edits
- Execute merge

### F6: GitHub Workflow Integration
- List available workflows
- Trigger workflow with manual dispatch
- Monitor workflow status
- View run logs

### F7: Agent Assignment
- Assign a project to a specific agent (claude code, qwen, opencode, codex)
- Agent receives context and task
- Results surface in dashboard

---

## UI Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  ProjectRadar v2.0                              [⚙️] [🔄 Scan] │
├─────────────────────────────────────────────────────────────────┤
│  Path: [/home/cheta/code                        ] [Browse]      │
├───────────────────────────────┬─────────────────────────────────┤
│  PROJECTS (56)               │  DETAIL PANEL                    │
│  ┌─────────────────────────┐ │  ┌───────────────────────────┐ │
│  │ hermes-agent      ↑2    │ │  │ hermes-agent               │ │
│  │ main • 2h ago         │ │  │ /home/cheta/code/hermes-.. │ │
│  │ Session: claude 45m    │ │  │                             │ │
│  ├─────────────────────────┤ │  │ BRANCH: main               │ │
│  │ project_dashboard ⚡    │ │  │ ↕ AHEAD 3 / BEHIND 2       │ │
│  │ main • just now        │ │  │                             │ │
│  │ Session: qwen 12m      │ │  │ LAST SESSION               │ │
│  ├─────────────────────────┤ │  │ Tool: claude-code          │ │
│  │ search-tracker    ↓7    │ │  │ Duration: 45m               │ │
│  │ dev • 3d ago           │ │  │ Tokens: 125K in / 89K out   │ │
│  │ Session: none           │ │  │ Files: src/index.ts, ...    │ │
│  └─────────────────────────┘ │  │                             │ │
│                              │  │ [PUSH] [PULL] [AI MERGE]   │ │
│  ─────────────────────────── │  │ [🔍 View Sessions]         │ │
│  SESSIONS                    │  │                             │ │
│  ┌─────────────────────────┐ │  │ REMOTE CHANGES (2)         │ │
│  │ claude-code (12)        │ │  │ • fix: auth bug #42        │ │
│  │ qwen (34)               │ │  │ • feat: add websocket      │ │
│  │ opencode (8)            │ │  │                             │ │
│  │ codex (2)               │ │  │ LOCAL CHANGES (3)          │ │
│  └─────────────────────────┘ │  │ • refactor: extract utils   │ │
│                              │  │ • docs: update readme      │ │
│                              │  │                             │ │
│                              │  └───────────────────────────┘ │
└──────────────────────────────┴─────────────────────────────────┘
```

---

## Tech Stack

- **Runtime:** Bun
- **Backend:** Hono (TypeScript)
- **Frontend:** SvelteKit 5 + Vite
- **CLI:** Ink (React-like TUI) or Bubble Tea (Go) or blessed-contrib (Node)
- **Styling:** Tailwind CSS v4 (dark neo-brutalist theme)
- **Database:** SQLite (sessions, project metadata)
- **Git:** Native git commands
- **Session Parsing:** Tool-specific parsers

---

## Dual Interface Design

### CLI Tool (`pradar`)

TTY-first interface with keyboard navigation:

```bash
pradar scan ~/code                    # Scan projects
pradar status                        # Dashboard overview
pradar status --filter=action        # Only action items
pradar status --filter=stale         # Only stale projects
pradar status --filter=project_name  # Single project
pradar sessions hermes-agent         # Sessions for project
pradar push hermes-agent             # Push project
pradar pull hermes-agent             # Pull project
pradar ai-merge hermes-agent         # AI merge
pradar watch                         # Real-time monitoring mode
```

#### CLI Layout (24-80 column responsive)

**Compact View (default, fits 50+ projects):**
```
PRADAR v2.0 | ~/code | 56 projects | 12 need action

🔴 ACTION (12)
  hermes-agent    ↑3 ↓2  main     2h  claude:45m
  search-tracker  ⚡     dev      3d  qwen:12m
  aaa-memory      ↓7     feat/sync 1d  -

🟡 STALE (8)
  project_x       ⊘     main      14d never touched
  old_experiment  ↑1    main      7d  codex:21d

🟢 CLEAN (34)
  agent-zero      ✓     main      1h  opencode:2h
  ...

[↑↓] Navigate  [Enter] Details  [p] Push  [P] Pull  [q] Quit
```

**Detail View (per project):**
```
HERMES-AGENT
/home/cheta/code/hermes-agent

GIT:  ↕ AHEAD 3 / BEHIND 2        BRANCH: main
SESS: claude-code (12) • qwen (34) • last: 2h ago
STALE: ⚠️ No push in 5d

── REMOTE ─────────────────────────────────
 • feat/auth-fix (#42)        Alice   2h
 • fix/typo-in-readme         Bob     5h

── LOCAL ──────────────────────────────────
 • refactor: extract utils    You     1h
 • docs: update api spec      You     3h

[1-9] Switch view  [p] Push  [P] Pull  [m] Merge  [q] Back
```

### Web UI Layout

Progressive disclosure with attention-first sorting:

```
┌────────────────────────────────────────────────────────────────────────┐
│  PRADAR v2.0      [Scan Path: ~/code ▼]   [🔄] [⚙️]   [🔍 Search]   │
├────────────────────────────────────────────────────────────────────────┤
│  TABS: [Dashboard] [Projects] [Sessions] [Agents] [Workflows]        │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  ┌─ DASHBOARD ────────────────────────────────────────────────────────┐│
│  │  56 projects  │  12 🔴 Action  │  8 🟡 Stale  │  34 🟢 Clean  ││
│  │                                                                        ││
│  │  LAST SCAN: 2 min ago              [Auto-refresh: 5m ●]             ││
│  └────────────────────────────────────────────────────────────────────┘│
│                                                                        │
│  ┌─ ACTION NEEDED ───────────────────────────────────────────────────┐│
│  │                                                                     ││
│  │  hermes-agent         ↕ 3↑/2↓  main    [PUSH] [PULL] [AI MERGE]  ││
│  │  search-tracker       ⚡ DIVERGED  dev  [PUSH] [PULL] [AI MERGE]  ││
│  │  project_dashboard    ↑5  main    [PUSH] [FETCH]                 ││
│  │                                                                     ││
│  └────────────────────────────────────────────────────────────────────┘│
│                                                                        │
│  ┌─ STALE PROJECTS ──────────────────────────────────────────────────┐│
│  │                                                                     ││
│  │  old-experiment      ⊘ No remote   21d  [Archive] [Delete]       ││
│  │  test-repo-3         ✓ SYNCED      14d  [Open] [Archive]          ││
│  │                                                                     ││
│  └────────────────────────────────────────────────────────────────────┘│
│                                                                        │
│  ┌─ RECENT SESSIONS ─────────────────────────────────────────────────┐│
│  │                                                                     ││
│  │  claude-code  hermes-agent   45m   125K/89K tokens   2h ago      ││
│  │  qwen         search-tracker 12m   45K/23K tokens   3h ago       ││
│  │  opencode     agent-zero     28m   67K/41K tokens   yesterday     ││
│  │                                                                     ││
│  └────────────────────────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────────────────────────┘
```

### At-A-Glance Display Rules

1. **Compact cards** — 1 line per project in list view
2. **Color coding** — Border/background color = priority
3. **Sort by priority** — Action needed first, stale second, clean last
4. **Badge counts** — Header shows counts for each category
5. **Keyboard shortcuts** — CLI allows rapid navigation without mouse
6. **Filter chips** — Web UI has quick filter buttons: [All] [Action] [Stale] [Clean]
7. **Summary bar** — Top always shows: total projects, action count, stale count

### Progressive Disclosure

1. **Level 1 (List):** 1 line per project — name, status icon, branch, age
2. **Level 2 (Expanded):** + ahead/behind, last session, stale warning
3. **Level 3 (Detail):** Full git log, session history, operation buttons
4. **Level 4 (Full):** Session transcripts, file diffs, workflow runs

---

## CLI Commands (Full Reference)

```bash
# Core Commands
pradar                           # Dashboard (default view)
pradar scan [path]               # Scan for projects
pradar status [project]         # Git status with truth detection
pradar list                      # Compact list view
pradar watch                     # Real-time monitoring (auto-refresh)

# Git Operations
pradar push [project]            # Push to remote
pradar pull [project]           # Pull from remote
pradar fetch [project]          # Fetch all remotes
pradar merge [project] [branch]  # Merge branch
pradar ai-merge [project]       # LLM-driven merge

# Session Commands
pradar sessions [project]        # List sessions for project
pradar session [id]              # Show session detail
pradar index                     # Re-index all sessions

# Filter Commands
pradar --filter=action           # Only action needed
pradar --filter=stale            # Only stale projects
pradar --filter=clean            # Only clean projects
pradar --sort=age                # Sort by last activity
pradar --sort=name               # Sort by name

# Output Formats
pradar --format=table            # ASCII table (default)
pradar --format=json             # JSON output
pradar --format=csv              # CSV output
pradar --format=minimal         # One line per project
```

---

## Level 9 Features (Future/Aspirational)

### L9.1: MCP Server Integration
Expose ProjectRadar as a Model Context Protocol server for AI agent integration.

```
# ProjectRadar MCP tools:
- radar_scan_projects      → List all projects with status
- radar_get_session        → Get session details
- radar_git_operation     → Execute git operation
- radar_ai_merge          → AI-driven merge
- radar_trigger_workflow  → GitHub workflow dispatch
```

### L9.2: Local LLM Integration
Support Ollama and LM Studio for fully local AI features.

```
pradar config set llm.provider ollama
pradar config set llm.model llama3.2
pradar config set llm.endpoint http://localhost:11434
```

Benefits:
- Zero API costs for AI merge
- Privacy-preserving (code never leaves machine)
- Faster response for local models

### L9.3: Autonomous PR Generation
Integrate with MergeBERT-style autonomous PR creation.

```
pradar auto-pr project --task="fix authentication bug" --branch=feat/auth-fix
```

Flow:
1. Analyze recent commits and diffs
2. Generate PR description with LLM
3. Create PR via GitHub API
4. Monitor CI status
5. Auto-merge when green (with guardrails)

### L9.4: LLM-as-Judge PR Quality Scoring
Score PRs using LLM-as-judge evaluation (κ=0.75 validated).

```
pradar score-pr project --pr=42
```

Metrics:
- Code clarity score (1-10)
- Test coverage estimate
- Security concern flag
- Documentation completeness
- Overall quality grade

### L9.5: Cost-Per-Feature Tracking
Track AI costs per feature/project.

```
pradar costs --project=hermes-agent --period=30d
```

Output:
```
FEATURE COSTS (30d)
  hermes-agent
    claude-code: $12.45 (45 sessions, 2.1M tokens)
    qwen:        $3.20  (23 sessions, 890K tokens)
    opencode:    $1.10  (8 sessions, 340K tokens)
    TOTAL:       $16.75
```

### L9.6: Semantic Commit Search
Natural language git history search (inspired by `sem`).

```
pradar search "when did we add the authentication feature?"
pradar search "who changed the login logic?"
```

Powered by local LLM or cloud API.

### L9.7: Multi-Agent Task Orchestration
Coordinate multiple AI agents for parallel work.

```
pradar orchestrate project --agents=claude,qwen --task="refactor core"
```

Features:
- Split work across agents
- Track individual progress
- Merge results automatically
- Handle conflicts via AI

### L9.8: Predictive Project Health
ML-based预测 of project health issues.

```
pradar predict project
```

Warnings:
- "Likely merge conflict in 3 days if current pace continues"
- "Project will become stale in 10 days without commits"
- "Debt accumulating: 15 TODOs added this week"

### L9.9: Natural Language Git Operations
Chat-style git interactions.

```
pradar chat "push my changes but don't force"
pradar chat "rebase onto latest main and resolve any conflicts"
pradar chat "create a PR with a summary of what I changed"
```

---

## Research Summary

### Key Findings

1. **Git Status Lies Without Fetch** (Confirmed)
   - Stack Overflow + Reddit confirm: git status compares against remote tracking branch, not actual remote
   - Must run `git fetch --all --prune` before any status check

2. **Bun:sqlite is Production-Ready** (Confirmed)
   - 3-6x faster than Node.js with better-sqlite3
   - Use `PRAGMA journal_mode = WAL` to avoid persistence bug

3. **Svelte 5 Runes for Real-Time** (Confirmed)
   - Perfect for high-frequency dashboard updates
   - SSE simpler than WebSockets for SvelteKit

4. **Multi-Agent Session Tracking Exists** (Confirmed)
   - claude-code-history-viewer supports Claude, Gemini, Codex, Cline, Cursor
   - claude-code-stats tracks tokens/cost/duration

5. **Market Gap Confirmed** (Confirmed)
   - No tool combines: git truth engine + multi-agent sessions + local-first + attention-first UI
   - git-kraken: GUI only, not local-first
   - lazygit: Single repo only
   - gita: No session tracking
   - claude-code-stats: Single agent only

### Competitive Advantages

| Feature | git-kraken | lazygit | gita | claude-code-stats | **ProjectRadar** |
|---------|-------------|---------|------|-------------------|-----------------|
| Git Truth Engine | ❌ | ❌ | ❌ | ❌ | **✅** |
| Multi-Agent Sessions | ❌ | ❌ | ❌ | ❌ | **✅** |
| Token/Cost Tracking | ❌ | ❌ | ❌ | ✅ | **✅** |
| CLI-First | ❌ | ✅ | ✅ | ✅ | **✅** |
| WebUI | ✅ | ❌ | ❌ | ❌ | **✅** |
| Local-First SQLite | ❌ | ✅ | ✅ | ✅ | **✅** |
| Attention-First UI | ❌ | ❌ | ❌ | ❌ | **✅** |
| AI Merge | ❌ | ❌ | ❌ | ❌ | **✅** |
| Languishing Detection | ❌ | ❌ | ❌ | ❌ | **✅** |

---

## Implementation Phases

---

## API Endpoints

### Git Operations
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/scan` | POST | Scan path for git repos |
| `/api/git/status` | GET | Get full git status with truth detection |
| `/api/git/fetch` | POST | Fetch all remotes |
| `/api/git/push` | POST | Push to remote |
| `/api/git/pull` | POST | Pull with options |
| `/api/git/merge` | POST | Merge branch |
| `/api/git/ai-merge` | POST | LLM-driven merge |

### Session Operations
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/sessions` | GET | List all sessions |
| `/api/sessions/:project` | GET | Sessions for project |
| `/api/sessions/:id` | GET | Session detail |
| `/api/sessions/index` | POST | Trigger re-index |

### Workflow Operations
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/workflows` | GET | List GitHub workflows |
| `/api/workflows/:id/dispatch` | POST | Trigger workflow |

---

## Implementation Phases

### Phase 0: CLI Shell + Scan Core
- Build `pradar` CLI with basic scan command
- Git truth engine (fetch + ahead/behind detection)
- Project list with priority sorting
- Filter flags (action/stale/clean)
- SQLite schema for project metadata

### Phase 1: Session Indexing
- Session scanner for all 4 tools (claude, qwen, opencode, codex)
- SQLite schema for sessions
- `pradar sessions` command
- Session detail view (duration, tokens, files)

### Phase 2: Git Operations
- Push/pull/merge commands
- Branch management
- Conflict detection and resolution flow
- Web UI git operation buttons

### Phase 3: AI Merge
- Conflict detection
- LLM integration (via OpenRouter/MiniMax)
- Merge proposal and approval flow

### Phase 4: Web UI
- Dashboard with attention-first layout
- Project detail views
- Session browser
- Git operation UI
- Real-time monitoring mode

### Phase 5: Agent Assignment + Workflows
- GitHub workflow listing and dispatch
- Agent task assignment
- Status monitoring

---

## Verification

1. Clone a test repo
2. Make local commits (don't push)
3. Push to remote from another source
4. Verify `pradar` shows "Ahead + Behind"
5. Run `pradar push` — verify local commits go up
6. Run `pradar pull` — verify remote commits come down
7. Verify "✓ SYNCED" only shows after verified sync
8. Verify stale detection fires after 7d inactivity
