# ProjectRadar Design System & Theme Update

**Date:** 2026-03-29  
**Author:** Captain Seamus "Barnacle" O'Byte  
**Status:** Design Spec  

---

## Visual Direction

**Inspiration:** Nano Banana API for AI-generated assets + Modern minimalism  
**Vibe:** Clean, spacious, micro-animations, organic shapes, generative backgrounds  

**NOT cyberpunk.** That's 2024 bullshit. This is 2026.

---

## Core Design Principles

1. **Negative Space is King** - Let elements breathe. No clutter.
2. **Micro-animations Everywhere** - Subtle motion on hover, load, interact
3. **AI-Generated Assets** - Nano Banana for backgrounds, icons, patterns
4. **Organic Borders** - No harsh lines. Rounded, soft, maybe wavy
5. **Status Through Color** - Green/yellow/red but muted, not neon
6. **Hero Imagery** - Big, beautiful Nano Banana header backgrounds
7. **Glassmorphism Touches** - Subtle blur on cards, not overdone

---

## Color Palette (2026 Modern)

### Primary (Brand)
```
Primary:      #6366F1  (Indigo - calm, professional)
Primary-Hover: #4F46E5
Primary-Light: #E0E7FF (10% opacity)
```

### Status Colors (Muted, Not Neon)
```
Success:      #10B981  (Emerald green - synced, clean)
Success-Soft: #D1FAE5

Warning:      #F59E0B  (Amber - ahead, needs attention)
Warning-Soft: #FEF3C7

Error:        #EF4444  (Red - conflicts, behind)
Error-Soft:   #FEE2E2

Info:         #3B82F6  (Blue - info, remote status)
Info-Soft:    #DBEAFE

Muted:        #9CA3AF  (Gray - disabled, secondary text)
Muted-Soft:   #F3F4F6
```

### Backgrounds
```
Bg-primary:   #FFFFFF
Bg-secondary: #F9FAFB (cards, panels)
Bg-tertiary:  #F3F4F6 (borders, dividers)
```

### Text
```
Text-primary:   #111827
Text-secondary: #6B7280
Text-muted:     #9CA3AF
```

---

## Typography

### Font Stack
```css
font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
```

### Scale
```
Hero:      48px / 700 weight
H1:        36px / 700
H2:        24px / 600
H3:        20px / 600
Body:      16px / 400
Small:     14px / 400
Tiny:      12px / 400
```

---

## Nano Banana Integration

### API Key
```bash
# Global env var (already set)
NANO_BANANA_API_KEY
```

### Asset Generation Strategy

#### 1. Hero Backgrounds (Header)
**Prompt:** `"abstract organic flowing shapes, soft gradient, indigo and white, minimalist, 4k wallpaper"`
**Usage:** Main page header, behind path input
**Size:** 1920x400px
**Endpoint:** `/api/generate/image`

#### 2. Status Icons (Project Cards)
**Prompts:**
- Clean/Synced: `"minimal green checkmark icon, soft shadow, white background"`
- Ahead: `"upward arrow icon, amber color, minimalist"`
- Behind: `"downward arrow icon, blue color, minimalist"`
- Conflict: `"warning triangle, red, soft edges"`
- Dirty: `"pencil edit icon, gray"`

**Usage:** Project card status badges
**Size:** 64x64px each
**Style:** Consistent, flat, no outlines

#### 3. Background Patterns (Cards)
**Prompt:** `"subtle geometric pattern, very light gray, seamless tile"`
**Usage:** Card backgrounds (5% opacity overlay)
**Size:** 200x200px tile

#### 4. Loading Animations
**Prompt:** `"animated loading spinner, indigo dots in circle, transparent background"`
**Usage:** Scan progress, git operations
**Format:** GIF or APNG
**Size:** 48x48px

#### 5. Section Dividers
**Prompt:** `"wavy line divider, gradient indigo to purple, transparent background"`
**Usage:** Between sections
**Size:** 1200x20px

#### 6. Empty States
**Prompt:** `"minimal illustration of empty folder, soft colors, friendly"`
**Usage:** No projects scanned yet
**Size:** 300x200px

---

## Component Styles

### Path Bar (Top Input)
```css
/* Glassmorphism + Nano Banana hero bg */
.path-bar {
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 16px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06);
  
  /* Micro-animation */
  transition: all 0.2s ease;
  
  &:focus-within {
    box-shadow: 0 8px 32px rgba(99, 102, 241, 0.15);
    border-color: #6366F1;
  }
}
```

### Project Cards
```css
.project-card {
  background: #FFFFFF;
  border-radius: 12px;
  border: 1px solid #F3F4F6;
  padding: 20px;
  
  /* Subtle shadow */
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  
  /* Hover lift */
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  
  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  }
  
  /* Nano Banana pattern overlay at 5% */
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image: url('/assets/pattern-geo-light.png');
    opacity: 0.05;
    pointer-events: none;
  }
}
```

### Status Badges
```css
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 9999px;
  font-size: 13px;
  font-weight: 500;
  
  /* Status-specific colors */
  &.clean {
    background: #D1FAE5;
    color: #065F46;
  }
  
  &.ahead {
    background: #FEF3C7;
    color: #92400E;
  }
  
  &.conflict {
    background: #FEE2E2;
    color: #991B1B;
  }
  
  /* Nano Banana icon */
  img {
    width: 16px;
    height: 16px;
  }
}
```

### Buttons (Primary)
```css
.btn-primary {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%);
  color: white;
  padding: 10px 20px;
  border-radius: 10px;
  font-weight: 500;
  border: none;
  
  /* Micro-animation */
  transition: all 0.2s ease;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.3);
  
  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 16px rgba(99, 102, 241, 0.4);
  }
  
  &:active {
    transform: translateY(0);
  }
}
```

### Scan Button (Special)
```css
.btn-scan {
  /* Animated gradient on hover */
  background: linear-gradient(135deg, #6366F1 0%, #8B5CF6 50%, #6366F1 100%);
  background-size: 200% 200%;
  
  animation: gradient-shift 3s ease infinite;
  
  @keyframes gradient-shift {
    0%, 100% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
  }
}
```

### Progress Bars (Scan Progress)
```css
.progress-bar {
  height: 6px;
  background: #F3F4F6;
  border-radius: 9999px;
  overflow: hidden;
  
  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #6366F1, #8B5CF6);
    border-radius: 9999px;
    
    /* Smooth fill animation */
    transition: width 0.3s ease;
    
    /* Nano Banana shimmer effect */
    position: relative;
    
    &::after {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: linear-gradient(
        90deg,
        transparent,
        rgba(255, 255, 255, 0.3),
        transparent
      );
      animation: shimmer 1.5s infinite;
    }
  }
}

@keyframes shimmer {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}
```

### Branch Selector Dropdown
```css
.branch-selector {
  position: relative;
  
  select {
    appearance: none;
    background: #F9FAFB;
    border: 1px solid #E5E7EB;
    padding: 8px 32px 8px 12px;
    border-radius: 8px;
    font-size: 14px;
    cursor: pointer;
    
    /* Custom arrow */
    background-image: url("data:image/svg+xml,...");
    background-repeat: no-repeat;
    background-position: right 8px center;
    background-size: 16px;
    
    &:hover {
      border-color: #6366F1;
    }
  }
}
```

### Bulk Action Bar (Bottom)
```css
.bulk-action-bar {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%) translateY(100px);
  
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(16px);
  padding: 16px 24px;
  border-radius: 16px;
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.5);
  
  /* Slide up animation */
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  
  &.visible {
    transform: translateX(-50%) translateY(0);
  }
}
```

---

## Micro-animations

### 1. Card Entrance (Stagger)
```css
@keyframes card-entrance {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.project-card {
  animation: card-entrance 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  opacity: 0; /* Start hidden */
}

/* Stagger delay via JS or nth-child */
.project-card:nth-child(1) { animation-delay: 0.05s; }
.project-card:nth-child(2) { animation-delay: 0.1s; }
.project-card:nth-child(3) { animation-delay: 0.15s; }
/* etc */
```

### 2. Status Pulse (For Active Operations)
```css
@keyframes status-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
}

.status-active {
  animation: status-pulse 1.5s ease-in-out infinite;
}
```

### 3. Button Ripple (On Click)
```css
.btn-primary {
  position: relative;
  overflow: hidden;
  
  &::after {
    content: '';
    position: absolute;
    width: 100%;
    height: 100%;
    top: 0;
    left: 0;
    background: radial-gradient(
      circle,
      rgba(255, 255, 255, 0.4) 0%,
      transparent 60%
    );
    transform: scale(0);
    transition: transform 0.4s ease;
  }
  
  &:active::after {
    transform: scale(2);
  }
}
```

### 4. Loading Skeleton
```css
@keyframes skeleton-loading {
  0% { background-position: -200px 0; }
  100% { background-position: calc(200px + 100%) 0; }
}

.skeleton {
  background: linear-gradient(
    90deg,
    #F3F4F6 0%,
    #E5E7EB 50%,
    #F3F4F6 100%
  );
  background-size: 200px 100%;
  animation: skeleton-loading 1.5s ease-in-out infinite;
  border-radius: 8px;
}
```

### 5. Success Checkmark (After Push)
```css
@keyframes checkmark-draw {
  0% {
    stroke-dashoffset: 100;
  }
  100% {
    stroke-dashoffset: 0;
  }
}

@keyframes checkmark-bounce {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.2); }
}

.success-checkmark {
  circle {
    animation: checkmark-bounce 0.4s ease 0.2s both;
  }
  
  path {
    stroke-dasharray: 100;
    animation: checkmark-draw 0.4s ease 0.3s both;
  }
}
```

---

## Layout & Spacing

### Grid System
```css
/* Main content max-width */
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}

/* Project grid (responsive) */
.project-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 20px;
  
  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
}
```

### Section Spacing
```css
/* Generous whitespace */
.section {
  padding: 60px 0;
}

.section-header {
  margin-bottom: 40px;
}
```

---

## Nano Banana Asset Generation Script

```bash
#!/bin/bash
# scripts/generate-assets.sh

API_KEY="$NANO_BANANA_API_KEY"
OUTPUT_DIR="src/frontend/static/assets"

mkdir -p "$OUTPUT_DIR"

# Hero background
curl -X POST "https://api.nanobanana.com/v1/generate" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "abstract organic flowing shapes, soft gradient indigo and white, minimalist, 4k wallpaper",
    "width": 1920,
    "height": 400,
    "style": "minimal"
  }' \
  -o "$OUTPUT_DIR/hero-bg.png"

# Status icons
for icon in "checkmark green minimal" "arrow up amber" "arrow down blue" "warning triangle red" "pencil edit gray"; do
  curl -X POST "https://api.nanobanana.com/v1/generate" \
    -H "Authorization: Bearer $API_KEY" \
    -H "Content-Type: application/json" \
    -d "{
      \"prompt\": \"$icon icon, soft shadow, white background\",
      \"width\": 64,
      \"height\": 64,
      \"style\": \"flat\"
    }" \
    -o "$OUTPUT_DIR/icon-${icon// /-}.png"
done

echo "✅ Assets generated!"
```

---

## Implementation Tasks

### Phase 1: Nano Banana Asset Generation (30 min)
- [ ] Run asset generation script
- [ ] Download all icons, backgrounds, patterns
- [ ] Optimize with `svgo` if SVG
- [ ] Add to `src/frontend/static/assets/`

### Phase 2: CSS Variables & Theme (30 min)
- [ ] Create `src/frontend/src/app.css` with all variables
- [ ] Define color palette as CSS custom properties
- [ ] Add typography scale
- [ ] Import Inter font

### Phase 3: Component Styling (2 hours)
- [ ] Update `PathBar.svelte` with glassmorphism
- [ ] Update `ProjectCard.svelte` with new styles
- [ ] Update `StatusBadge.svelte` with Nano Banana icons
- [ ] Update `BulkActionBar.svelte` with slide animation
- [ ] Add micro-animations to all interactive elements

### Phase 4: Animations (1 hour)
- [ ] Add card entrance stagger on scan
- [ ] Add loading skeletons during scan
- [ ] Add success animations after push
- [ ] Add hover states everywhere

### Phase 5: Polish (30 min)
- [ ] Test on different screen sizes
- [ ] Add empty state illustration
- [ ] Add error state styling
- [ ] Performance check (60fps animations)

---

## Example Component (Updated ProjectCard.svelte)

```svelte
<script lang="ts">
  import type { Project } from '$lib/types';
  import StatusBadge from './StatusBadge.svelte';
  import BranchSelector from './BranchSelector.svelte';
  
  export let project: Project;
  export let isScanning = false;
  
  let expanded = $state(false);
  
  // Micro-animation: hover state
  let isHovered = $state(false);
</script>

<article 
  class="project-card"
  class:expanded
  on:mouseenter={() => isHovered = true}
  on:mouseleave={() => isHovered = false}
>
  <!-- Nano Banana pattern overlay -->
  <div class="pattern-overlay"></div>
  
  <header class="card-header">
    <h3 class="project-name">{project.name}</h3>
    <StatusBadge status={project.statusLabel} />
  </header>
  
  <div class="card-meta">
    <div class="meta-item">
      <img src="/assets/icon-folder.png" alt="" class="meta-icon" />
      <span>{project.fileCount} files</span>
    </div>
    <div class="meta-item">
      <img src="/assets/icon-size.png" alt="" class="meta-icon" />
      <span>{formatSize(project.folderSize)}</span>
    </div>
    {#if project.hasNodeModules}
      <div class="meta-item">
        <img src="/assets/icon-node.png" alt="" class="meta-icon" />
        <span>{formatSize(project.nodeModulesSize)}</span>
      </div>
    {/if}
  </div>
  
  {#if project.isGitRepo && project.gitStatus}
    <div class="git-status">
      <div class="status-row">
        <span class="label">Branch:</span>
        <BranchSelector 
          current={project.gitStatus.currentBranch}
          branches={project.gitStatus.branches}
        />
      </div>
      
      <div class="status-row">
        <span class="label">Remote:</span>
        <span class="value">
          {#if project.gitStatus.aheadCount > 0}
            <span class="ahead">↑{project.gitStatus.aheadCount}</span>
          {/if}
          {#if project.gitStatus.behindCount > 0}
            <span class="behind">↓{project.gitStatus.behindCount}</span>
          {/if}
          {#if project.gitStatus.aheadCount === 0 && project.gitStatus.behindCount === 0}
            <span class="synced">✓ Synced</span>
          {/if}
        </span>
      </div>
      
      {#if project.gitStatus.trackedChanges > 0 || project.gitStatus.untrackedCount > 0}
        <div class="status-row">
          <span class="label">Changes:</span>
          <span class="value">
            {project.gitStatus.trackedChanges} tracked, 
            {project.gitStatus.untrackedCount} untracked
          </span>
        </div>
      {/if}
    </div>
    
    <!-- Expandable commit/push panel -->
    {#if expanded}
      <div class="actions-panel" transition:slide>
        <!-- Commit form, push buttons, etc -->
      </div>
    {/if}
  {/if}
  
  <button class="expand-btn" on:click={() => expanded = !expanded}>
    {expanded ? 'Less' : 'More'}
  </button>
</article>

<style>
  .project-card {
    position: relative;
    background: #FFFFFF;
    border-radius: 12px;
    border: 1px solid #F3F4F6;
    padding: 20px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
    transition: all 0.2s ease;
    overflow: hidden;
  }
  
  .project-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  }
  
  .pattern-overlay {
    position: absolute;
    inset: 0;
    background-image: url('/assets/pattern-geo-light.png');
    opacity: 0.05;
    pointer-events: none;
  }
  
  /* ... rest of styles ... */
</style>
```

---

## Final Notes

**This is 2026 design:**
- Clean, not cluttered
- Animated, but subtle
- AI-generated, not stock
- Spacious, not cramped
- Professional, not gimmicky

**Nano Banana makes it unique** - every asset is custom-generated for this app.

**Let's build it.** 🚀
