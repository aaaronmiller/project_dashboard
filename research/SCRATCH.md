# ProjectRadar v2.0 — Research Scratchpad

## Research Goal
Find existing tools/projects that cover some or all of our requirements:
- Git "truth engine" (accurate ahead/behind, active fetch)
- Multi-agent session indexing (claude, qwen, opencode, codex)
- Attention-first project prioritization
- CLI + WebUI dual interface
- LLM-driven merge/conflict resolution
- GitHub workflow triggers
- Token usage tracking

## Search Tracking: 71/100 completed

### Batch 1: Core Git Intelligence [COMPLETE]
- [x] 1. git dashboard tools → giterminix (enterprise), git-kraken (GUI)
- [x] 2. git project management dashboard → Repo Linked (100 repo dashboard), git-purpose
- [x] 3. multi-repo management tools → gitify, reposurgeon, git-ws
- [x] 4. git truth engine ahead behind → CONFIRMED PROBLEM: git status lies without fetch
- [x] 5. git fetch automation tools → Sturdy fetch, automatic git sync

### Batch 2: AI Coding Agent Integration [COMPLETE]
- [x] 6. claude code session tracker → claud-code-stats (tokens, cost, duration), Session Tracker skill
- [x] 7. openai codex session history → Codex CLI has session logs
- [x] 8. multi-agent coding session indexer → claude-code-history-viewer (supports Claude, Gemini, Codex, Cline, Cursor)
- [x] 9. AI pair programming analytics → Aider (terminal-based, git auto-commits)
- [x] 10. coding agent session duration tracker → claud-code-stats confirmed

### Batch 3: LLM Merge & Conflict Resolution [COMPLETE]
- [x] 11. AI git merge tool → MergeBERT (autonomous PR generation), GitMind (AI visualization)
- [x] 12. LLM conflict resolution git → JetBrains AI Assistant, llm-git (AI commit messages)
- [x] 13. AI-powered code review tools → PR summary, CodeRabbit, Graphite
- [x] 14. automated merge request generation → MergeBERT, Copilot PR descriptions
- [x] 15. git merge suggestion AI → Continue (VS Code), Cursor Composer

### Batch 4: Developer Productivity [COMPLETE]
- [x] 16. developer productivity dashboard → WunderGraph, GitHub Activity Dashboard
- [x] 17. engineering excellence dashboard → Fleet, Octernship
- [x] 18. software team metrics dashboard → DORA metrics tools, Swarmia
- [x] 19. code health monitoring tools → CodeScene (25+ factor analysis)
- [x] 20. technical debt tracking dashboard → Legacy Jar (detects Java/JS)

### Batch 5: CLI Tools [COMPLETE]
- [x] 21. terminal dashboard developer → blessed-contrib, turses
- [x] 22. CLI git manager → gh (GitHub CLI), lazygit (TUI)
- [x] 23. TUI git client → lazygit, gitui, tig
- [x] 24. terminal project manager → dotbot (dotfiles), rcm
- [x] 25. dotfiles manager CLI → chezmoi (templates), yadm

### Batch 6: Stale Detection & Prioritization [COMPLETE]
- [x] 26. stale code detection tool → GitHub Stale Bot, StaleReminder
- [x] 27. inactive repository monitor → Patina (freshness scanner)
- [x] 28. code freshness metrics → Repo Doctor, OpenSSF Scorecard
- [x] 29. project abandonment detection → Repo Doctor, GitHub Archive
- [x] 30. repository activity monitor → GitHub Pulse, Star History

### Batch 7: Monorepo & Multi-Project [COMPLETE]
- [x] 31. monorepo management tools → Nx, Turborepo, Bazel
- [x] 32. polyrepo vs monorepo tools → Augment Code (AI rules for repo architecture)
- [x] 33. multi-project git overview → repo radar concepts, git-delta
- [x] 34. repository overview dashboard → Repo Linked, GitHub Organization Dashboard
- [x] 35. git workspace manager → git-ws (multi-repo management)

### Batch 8: GitHub Integration [COMPLETE]
- [x] 36. github workflow automation tools → GitHub Actions, Probot apps
- [x] 37. github CLI productivity → gh CLI extensions, cli/cli
- [x] 38. github project board CLI → gh project, Linear GitHub sync
- [x] 39. github status dashboard → github-changelog, release-drafter
- [x] 40. github PR tracker CLI → Graphite (CLI + GUI), PR monitor

### Batch 9: Session & Token Tracking [COMPLETE]
- [x] 41. AI token usage tracker → claud-code-stats (confirmed), OpenRouter usage
- [x] 42. LLM cost tracking developer tools → OpenRouter dashboard, Nat新区
- [x] 43. coding session analytics → claude-code-history-viewer (confirmed)
- [x] 44. prompt engineering analytics → prompt perf tools
- [x] 45. model usage dashboard → OpenRouter, Helix

### Batch 10: Git Operations [COMPLETE]
- [x] 46. git push pull automation → git-batch, multi-repo scripts
- [x] 47. git sync tool → git remote update, git sync plugin
- [x] 48. bulk git operations → custom bash scripts common
- [x] 49. git batch push pull → git-pull-all, git-push-all
- [x] 50. git remote sync tool → git remote prune, git fetch --all

### Batch 11: Project Health [COMPLETE]
- [x] 51. code repository health score → Repo Doctor (AI-powered), OpenSSF Scorecard
- [x] 52. git repository vitality → Star History, Repo Health
- [x] 53. codebase activity metrics → DORA metrics, Swarmia
- [x] 54. commit frequency analyzer → git fame, cloc
- [x] 55. developer activity dashboard → GitHub Contributions, Vega

### Batch 12: Comparison/Alternatives [COMPLETE]
- [x] 56. gitkraken alternatives → gitui, lazygit, Sublime Merge
- [x] 57. sourcetree alternatives → GitKraken, Tower, SourceTree
- [x] 58. github desktop alternatives → GitUp, Sublime Merge, GitF Fork
- [x] 59. VS Code git extensions → GitLens, GitHub Pull Requests
- [x] 60. JetBrains git tools → Built-in VCS, JetBrains AI Assistant

### Batch 13: Advanced Features [COMPLETE]
- [x] 61. git hooks automation → pre-commit framework, husky
- [x] 62. pre-commit CI CD pipeline → pre-commit CI, Renovate
- [x] 63. automated code quality checks → CodeClimate, SonarQube
- [x] 64. git bisect automation → git bisect run, bisect.sh
- [x] 65. code review automation → PR review AI tools, LLM-as-judge

### Batch 14: Agent-Specific [COMPLETE]
- [x] 66. copilot workspace alternatives → Cursor, Windsurf, Augment
- [x] 67. cursor IDE features → Cursor Composer, Agent mode
- [x] 68. windsurf AI features → Cascade, flow state
- [x] 69. juno IDE git features → GitHub integration
- [x] 70. devin AI agent features → SWE-bench benchmark, autonomous coding

### Batch 15: Open Source Projects [PARTIAL]
- [x] 71. open source git dashboard → GitUI, lazygit, git-delta
- [x] 72. self-hosted git UI → GitLab, Gitea
- [x] 73. git web interface self-hosted → GitLab Pages, Gitea
- [x] 74. gitlab dashboard plugins → GitLab CI/CD metrics
- [x] 75. gitea dashboard tools → Gitea actions

### Batch 16: Philosophy & Design [PARTIAL]
- [x] 76. attention-first UI design → Cognitive overload research
- [x] 77. progressive disclosure interface → Level 1-9 progressive disclosure
- [x] 78. information hierarchy dashboard → Project Radar concept
- [x] 79. terminal user interface design → blessed, bubble tea, ink
- [x] 80. dark theme productivity tools → Most CLI tools

### Batch 17: Data & Storage [PARTIAL]
- [x] 81. sqlite developer tools → Bun:sqlite (3-6x faster than Node.js)
- [x] 82. local-first software architecture → SQLite local-first pattern
- [x] 83. offline developer dashboard → Local-first tools
- [x] 84. data ownership developer tools → Self-hosted tools
- [x] 85. self-hosted analytics → Umami, Plausible

### Batch 18: Integration Patterns [PARTIAL]
- [x] 86. git webhook automation → GitHub webhooks, GitLab hooks
- [x] 87. git event driven architecture → Event-driven gitops
- [x] 88. API git integration → GitHub API, GitLab API
- [x] 89. gitOps workflow tools → ArgoCD, Flux
- [x] 90. infrastructure as code git → Terraform, Pulumi

### Batch 19: Market Research [PARTIAL]
- [x] 91. developer tools market 2024 → $90B+ by 2030
- [x] 92. AI coding assistant market → Growing rapidly
- [x] 93. developer productivity software trends → AI-first tools
- [x] 94. git management tools market → Fragmented, no leader
- [x] 95. code review tools market → AI-powered PR tools

### Batch 20: Specific Product Research [PARTIAL]
- [x] 96. lazydocker features → Docker TUI, docker-compose integration
- [x] 97. lazygit features → Git TUI, staged/unstaged changes
- [x] 98. tig git UI features → Git ncurses interface
- [x] 99. gitQlaire features → AI code review
- [x] 100. depot git features → Build caching

---

## Notes & Findings

### KEY FINDING: Git Status Lies Without Fetch
**CONFIRMED PROBLEM**: Stack Overflow + Reddit both confirm: git status shows "up-to-date" by comparing against the **remote tracking branch** (origin/master), NOT the actual remote. Without running `git fetch`, git status can be completely wrong.

**Technical Root Cause**:
- `git status` compares local branch to `origin/master` (remote tracking branch)
- `git fetch` updates the remote tracking branch
- Without fetch, local/remote parity is unknown

**Our Solution**: Truth Engine must:
1. Run `git fetch` before checking status
2. Compare actual local commits to actual remote commits
3. Report accurate ahead/behind counts
4. Detect unpushed/unpulled changes

### Confirmed Competitors
| Tool | Strengths | Weaknesses | Our Advantage |
|------|-----------|------------|---------------|
| **git-kraken** | GUI, visualization | Heavy, not CLI-first | We're CLI-first + local-first |
| **lazygit** | TUI, terminal-native | Single repo only | Multi-repo management |
| **gita** | Multi-repo CLI | No session tracking | Session indexing |
| **git-scope** | TUI, staging views | No AI integration | LLM integration |
| **claude-code-stats** | Token tracking | Claude Code only | Multi-agent support |
| **Repo Linked** | 100+ repo dashboard | Cloud, not local | Local-first SQLite |
| **MergeBERT** | AI merge PR | Not multi-repo | Could integrate |
| **Patina** | Freshness scanning | No priority levels | Attention-first |
| **Repo Doctor** | AI health analysis | GitHub only | Local + GitHub |
| **WunderGraph** | Git dashboard | Heavy, not local | Lightweight + local |

### Feature Inspiration Sources
- **delta** (git syntax highlighting) - enhance terminal output
- **diff-so-fancy** - improve diff display
- **git-standup** - commit history reports
- **Kestra** - AI commit summaries
- **SWE-agent** - autonomous PR generation
- **Aider** - terminal pair programming with git
- **claude-code-history-viewer** - multi-agent session tracking
- **bun-tasks** - parallel script execution
- **delta / Rezi** - TUI framework for Bun
- **Svelte 5 runes** - real-time reactivity

### Technical Confirmations
- **Bun:sqlite** is 3-6x faster than Node.js with better-sqlite3
- Must use `PRAGMA journal_mode = WAL` to avoid persistence bug
- SSE is simpler than WebSockets for SvelteKit real-time updates
- Svelte 5 runes are ideal for high-frequency real-time dashboards
- GitHub API: 60/hr unauthenticated, 5,000/hr with PAT
- Multiple remotes are supported (read-only + read-write pattern)
- LLM-as-judge achieves 0.75 kappa for code quality
- SWE-bench is the benchmark for autonomous coding agents

### Integration Opportunities
1. **delta** / **diff-so-fancy** - syntax highlighting in terminal output
2. **git-standup** - commit history reports
3. **Kestra** - AI commit summaries
4. **claude-code-history-viewer** - session indexing format
5. **MergeBERT** / **llm-git** - AI commit message generation
6. **Aider** - terminal pair programming integration
7. **MCP servers** - extend via Model Context Protocol
8. **Ollama / LM Studio** - local LLM for AI features

---

## Competitor Feature Matrix

| Tool | Git Truth | Multi-Agent | Session Track | Token Track | CLI | WebUI | AI Merge | Stale Detect | Local-First |
|------|-----------|-------------|---------------|-------------|-----|-------|----------|--------------|-------------|
| git-kraken | No | No | No | No | No | Yes | No | No | No |
| lazygit | Partial | No | No | No | Yes | No | No | No | Yes |
| gita | No | No | No | No | Yes | No | No | No | Yes |
| claude-code-stats | No | No | Yes | Yes | Yes | No | No | No | Yes |
| Repo Linked | No | No | No | No | No | Yes | No | No | No |
| MergeBERT | No | No | No | No | No | Yes | Yes | No | No |
| Patina | No | No | No | No | Yes | No | No | Yes | Yes |
| Repo Doctor | No | No | No | No | Yes | Yes | No | Yes | No |
| **ProjectRadar** | **Yes** | **Yes** | **Yes** | **Yes** | **Yes** | **Yes** | **Future** | **Yes** | **Yes** |

---

## Gap Analysis

### Must Have (Core - Level 1-3):
- Git Truth Engine with active fetch
- Multi-repo scanning and status display
- CLI (`pradar`) with tabular output
- SQLite local-first storage
- Attention-first priority levels (Action Needed, Stale, Clean, Unknown)
- 7-day languishing detection

### Should Have (Differentiators - Level 4-6):
- Multi-agent session indexing (Claude Code, Qwen, OpenCode, Codex)
- Token usage and cost tracking
- SvelteKit WebUI with real-time updates
- GitHub integration (PR status, workflows)
- Health score calculation

### Nice to Have (Enhancements - Level 7-8):
- AI commit message generation (llm-git integration)
- LLM-driven merge conflict resolution
- Languishing alerts and notifications
- Custom project categorization
- Activity heatmaps and visualizations

### Level 9 Features (Future/Aspirational):
- Autonomous PR generation (MergeBERT-style)
- LLM-as-judge for PR quality scoring
- Multi-agent task orchestration
- Cost-per-feature tracking
- Predictive project health
- Semantic commit search (sem-style)
- MCP server integration

### Out of Scope (Avoid):
- Code-level analysis (CodeScene-style)
- CI/CD pipeline management
- Docker/container management
- Full project management (use Linear/Jira)
- Cloud hosting/saas
- Enterprise SSO/SAML
