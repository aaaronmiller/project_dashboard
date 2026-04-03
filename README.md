# ProjectRadar - 2026 Modern Git Project Monitor

> **Monitor and synchronize all your Git repositories from a beautiful web interface**

![Status](https://img.shields.io/badge/status-ready-green)
![Version](https://img.shields.io/badge/version-0.1.0-blue)

---

## 🚀 Quick Start

```bash
cd project_dashboard
bun run dev
```

**Opens at:** http://localhost:3000

---

## ✨ Features

### Scan & Monitor
- 🔍 **One-Click Scan** - Analyze all projects in a folder instantly
- 📊 **Real-time Status** - See ahead/behind counts, untracked files, conflicts
- 📁 **Smart Detection** - Automatically identifies Git repos vs regular folders
- 📦 **Node Modules Aware** - Shows node_modules size separately

### Git Operations
- 💾 **Commit** - Stage and commit changes with custom messages
- 🚀 **Push** - Push to remote branches with conflict detection
- 🌿 **Branch Management** - Switch branches, create backup branches
- 📥 **Fetch** - Update remote branch information
- ⚠️ **Conflict Resolution** - Push to new branch when conflicts detected

### Modern UI/UX
- 🎨 **2026 Clean Design** - Professional indigo theme, muted colors
- ✨ **Micro-animations** - Smooth transitions, hover effects, progress shimmer
- 📱 **Responsive** - Works on desktop and tablet
- 🎭 **Glassmorphism** - Subtle blur effects on path bar and bulk actions
- 📊 **Live Progress** - Real-time scan and bulk operation progress

---

## 🎯 Use Cases

### "I have 50+ projects and need to sync them all"
1. Enter your projects folder path (e.g., `~/code`)
2. Click **Scan**
3. Click **Push All** to sync everything at once

### "I made changes but remote has conflicts"
1. Click **Push** on a project
2. When conflict detected, enter a backup branch name
3. Click **Push to New Branch**
4. Your remote main stays untouched, changes pushed to backup branch

### "Which projects have uncommitted changes?"
1. Scan your projects folder
2. Look for **📝 Changes** badge
3. Expanded view shows exact modified files

---

## 🛠️ Tech Stack

- **Runtime:** Bun
- **Backend:** Hono (TypeScript)
- **Frontend:** SvelteKit 5 + Vite
- **Styling:** Tailwind CSS v4
- **Git:** Native git commands via Bun.spawn
- **Testing:** Vitest

---

## 📁 Project Structure

```
project_dashboard/
├── src/
│   ├── server/          # Hono backend API
│   │   ├── index.ts     # Main server entry
│   │   └── middleware/  # Path validation, error handling
│   ├── lib/             # Shared libraries
│   │   ├── git.ts       # Git operations
│   │   └── fs.ts        # File system utilities
│   └── frontend/        # Svelte frontend
│       ├── src/
│       │   ├── components/  # UI components
│       │   ├── routes/      # App routes
│       │   └── lib/         # Stores, API helpers
│       └── static/          # Static assets
├── scripts/
│   └── generate-assets.sh   # Nano Banana asset generator
├── specs/                   # Technical specifications
└── tests/                   # Unit & integration tests
```

---

## 🔌 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/scan` | POST | Scan directory for projects |
| `/api/scan-stream` | POST | Stream scan results progressively |
| `/api/git/branches` | GET | Get local and remote branches |
| `/api/git/fetch` | POST | Fetch from remote |
| `/api/git/commit` | POST | Commit changes |
| `/api/git/push` | POST | Push to branch |
| `/api/git/push-new-branch` | POST | Create and push to new branch |
| `/api/git/commit-push` | POST | Atomic commit + push |

---

## 🎨 Design System

### Colors (2026 Modern)
- **Primary:** `#6366F1` (Indigo)
- **Success:** `#10B981` (Emerald)
- **Warning:** `#F59E0B` (Amber)
- **Error:** `#EF4444` (Red)
- **Info:** `#3B82F6` (Blue)

### Typography
- **Primary Font:** DM Sans
- **Monospace:** JetBrains Mono

### Animations
- Card entrance stagger
- Hover lift effect
- Progress bar shimmer
- Success checkmark bounce
- Bulk action bar slide-up

---

## 🧪 Testing

```bash
# Run all tests
bun run test

# Unit tests only
bun run test:unit

# Integration tests only
bun run test:integration
```

---

## 📝 Scripts

| Command | Description |
|---------|-------------|
| `bun run dev` | Start development server |
| `bun run start` | Start production server |
| `bun run build` | Build for production |
| `bun run test` | Run tests |
| `bun run typecheck` | Type check with TypeScript |
| `./scripts/generate-assets.sh` | Generate Nano Banana assets |

---

## 🔧 Configuration

### Environment Variables

No environment variables required for local use.

Optional:
```bash
# Nano Banana API for AI-generated assets
export NANO_BANANA_API_KEY="your-api-key"
```

### Settings

Settings are stored in browser localStorage:
- `lastPath` - Last scanned folder path

---

## 🐛 Troubleshooting

### "Scan returns empty results"
- Ensure path is absolute (e.g., `/home/cheta/code` not `~/code`)
- Check folder permissions
- Verify subdirectories exist

### "Push fails with authentication error"
- Configure Git credentials:
  ```bash
  git config --global credential.helper store
  ```
- Or use SSH keys for GitHub

### "Port 3000 already in use"
```bash
export PORT=3001
bun run dev
```

---

## 📄 License

MIT - See LICENSE file

---

## 🙏 Acknowledgments

- Design inspired by 2026 modern minimalism
- Nano Banana API for AI-generated assets
- Built with Charm.sh ecosystem principles

---

**Made with ❤️ and lots of ☕**
