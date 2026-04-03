# Changelog

## [Unreleased]

### Added
- Added unit coverage for filesystem and git helpers plus validation-path integration coverage.
- Added dedicated backend commit and push endpoints to support separate UI actions and bulk push flows.
- Added root changelog tracking for ongoing project work.
- **2026 Modern Clean Theme** - New design with indigo primary, muted status colors, negative space
- **Micro-animations** - Card entrance stagger, hover lifts, button ripple, progress shimmer, success bounce
- **Nano Banana Asset Generation** - Script to generate AI-powered backgrounds, icons, patterns
- **Bulk Action Bar** - Slide-up animation with glassmorphism, real-time progress tracking

### Changed
- Improved Git command execution reliability and current-branch parsing in repository status detection.
- Upgraded the project cards with separate commit/push actions, editable branch targeting, untracked-file inclusion, and clearer inline feedback.
- Expanded the bulk action bar with progress and result summaries and wired `Push All` to push eligible repositories.
- **Updated PathBar** - Glassmorphism design with hero gradient background
- **Updated StatusBadge** - Emoji icons, modern pill styling with soft colors
- **Updated App Header** - Hero gradient background with modern typography
- **Updated CSS Variables** - Professional 2026 color palette (indigo, emerald, amber, red)

### Fixed
- Fixed commit/push workflow behavior for repositories without remotes, matching the expected `no_remote` outcome.
- Fixed frontend error handling for empty scan paths and network/API failure cases.
- Added structured audit logging for scan, fetch, commit, and push actions.

### Styled (2026 Design Update)
- ✅ app.css - Complete theme overhaul
- ✅ PathBar.svelte - Glassmorphism, clean inputs
- ✅ StatusBadge.svelte - Emoji icons, soft colors
- ✅ BulkActionBar.svelte - Slide-up animation, glassmorphism
- ✅ App.svelte - Hero header gradient
- ⏳ ProjectCard.svelte - Needs update (next)
- ⏳ Nano Banana assets - Placeholder created, ready for API key
