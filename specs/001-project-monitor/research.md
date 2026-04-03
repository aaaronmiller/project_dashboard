# Research: Project Monitor Technical Decisions

**Feature**: ProjectRadar - Project Monitoring Dashboard
**Date**: 2026-03-05

## Decisions

### 1. Testing Framework: Vitest

**Decision**: Use Vitest for all unit and integration testing.

**Rationale**:
- Native Bun support (fast, no transpilation)
- Vite ecosystem alignment (SvelteKit uses Vite)
- JIT compilation, fast watch mode
- Built-in coverage, mocking, snapshot support
- Works well with Svelte component testing via `@testing-library/svelte`

**Alternatives considered**:
- Jest: slower with Bun, requires more configuration
- Ava: good but less ecosystem integration with Vite/Svelte
- Bun test: too new, limited community adoption

**Conclusion**: Vitest is the industry standard for Vite-based projects and integrates seamlessly.

---

### 2. Streaming Scan Implementation: ReadableStream with Hono

**Decision**: Implement progressive scan results using Server-Sent Events (SSE) or chunked JSON streaming.

**Rationale**:
- User experience benefit for large folders (100+ projects)
- Hono supports streaming responses natively via `Response.body = stream`
- Simple to implement: scan each directory sequentially, push results as they're ready
- Client-side can append results incrementally using EventSource or fetch reader

**Alternatives considered**:
- Wait for complete scan then return: simpler but poor UX for large scans (SC-001: 5s for 100 projects - acceptable but streaming is better)
- WebSocket: overkill for one-way push, SSE sufficient
- Chunked transfer encoding: works but SSE provides cleaner API

**Implementation plan**:
- Backend: `POST /api/scan-stream` returns `ReadableStream<ProjectStatus[]>`
- Each scan iteration: compute project metadata, serialize to JSON, enqueue
- Client: use `fetch()` with `response.body.getReader()` to read chunks and append

**Conclusion**: Streaming provides immediate feedback and aligns with Constitution Principle V (Observability) - users see progress.

---

### 3. Svelte 5 Component Patterns with Runes

**Decision**: Use Svelte 5 runes ($state, $derived, $effect) for all state management.

**Rationale**:
- Modern, explicit reactivity (fits the "clean code" principle)
- Better TypeScript support
- Less magic, more predictable
- Official future of Svelte

**Component structure**:
- `+layout.svelte`: Set up fonts (Google Fonts: DM Sans, JetBrains Mono), global styles
- `+page.svelte`: Main dashboard container, holds $state stores
- Components:
  - `PathBar.svelte`: Input + Scan button + validation
  - `ProjectCard.svelte`: Individual project display, expands/collapses
  - `BranchSelector.svelte`: Dropdown for branch selection
  - `StatusBadge.svelte`: Color-coded status indicator with animations
  - `CommitPanel.svelte`: Inline commit input + target branch selector
  - `BulkActionBar.svelte`: Global Scan All & Push All action
  - `SkeletonCard.svelte`: Loading placeholder with shimmer

**Conclusion**: Svelte 5 runes provide clean, maintainable reactive state management.

---

### 4. Git Command Security

**Decision**: Use `Bun.spawn` with array arguments (no shell string concatenation).

**Rationale**:
- Constitution Principle (Security) requires injection prevention
- Bun.spawn with `cmd: ['git', 'status', '--porcelain=v2', '--branch']` avoids shell injection
- No need for shell escaping, safer by design
- Better performance (no shell spawn)

**Path validation**:
- Backend validates all user-provided paths are within allowed root
- Normalize with `realpath()` and check prefix
- Reject paths outside root with 400 error

**Conclusion**: Array-based spawn + path validation meets security requirements.

---

### 5. API Design: RESTful with Hono

**Decision**: Standard REST endpoints with JSON payloads:

- `POST /api/scan` → `ProjectStatus[]` (or streaming variant)
- `POST /api/scan-stream` → `ReadableStream<ProjectStatus>`
- `POST /api/git/commit-push` → `{ success: boolean, message: string, commitHash?: string }`
- `POST /api/git/fetch` → `{ success: boolean }`
- `GET /api/git/branches?path=...` → `{ branches: string[], current: string }`
- `POST /api/git/push-new-branch` → `{ success: boolean, branchName: string }`

**Rationale**:
- Simple, predictable, matches Hono conventions
- RESTful semantics map well to CRUD operations
- Can add streaming later without breaking existing

**Conclusion**: REST API is sufficient, can extend with streaming if needed.

---

## Other Notes

- **node_modules handling**: Use `du -sk node_modules` to get size, exclude from file count entirely (performance)
- **Conflict detection**: Parse `git status --porcelain=v2`; look for `u` (unmerged) or `1`/`2` entries with conflict status
- **Count-up animation**: Use Svelte `tweened` store for numeric values on mount
- **LocalStorage**: Store last scanned path; on page load, pre-fill input (but still require user to click Scan)
