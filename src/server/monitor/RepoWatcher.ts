import { watch } from 'node:fs';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';

export class RepoWatcher extends EventEmitter {
  private gitDir: string;
  private refsWatcher: ReturnType<typeof watch> | null = null;
  private headWatcher: ReturnType<typeof watch> | null = null;
  private configWatcher: ReturnType<typeof watch> | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(repoPath: string) {
    super();
    this.gitDir = join(repoPath, '.git');
    this.startWatching();
  }

  private startWatching() {
    // Watch .git/refs/heads/ and .git/refs/remotes/ for branch changes
    const refsHeads = join(this.gitDir, 'refs', 'heads');
    const refsRemotes = join(this.gitDir, 'refs', 'remotes');

    try {
      this.refsWatcher = watch(refsHeads, { recursive: true }, (eventType, filename) => {
        this.onGitChange('ref');
      });
    } catch {
      // refs/heads might not exist yet
    }

    try {
      this.refsWatcher = watch(refsRemotes, { recursive: true }, (eventType, filename) => {
        this.onGitChange('ref');
      });
    } catch {
      // refs/remotes might not exist
    }

    // Watch .git/HEAD for branch switches
    try {
      this.headWatcher = watch(join(this.gitDir, 'HEAD'), (eventType, filename) => {
        this.onGitChange('ref');
      });
    } catch {
      // HEAD might not exist
    }

    // Watch .git/config for remote changes
    try {
      this.configWatcher = watch(join(this.gitDir, 'config'), (eventType, filename) => {
        this.onGitChange('config');
      });
    } catch {
      // config might not exist
    }

    // Watch packed-refs (git gc packs refs into this file)
    try {
      watch(this.gitDir, (eventType, filename) => {
        if (filename === 'packed-refs') {
          this.onGitChange('ref');
        }
      });
    } catch {
      // .git dir might not be watchable
    }
  }

  private onGitChange(type: 'ref' | 'file' | 'config') {
    if (this.closed) return;

    // Debounce: Git operations often write multiple files rapidly
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.emit('change', type);
    }, 200);
  }

  close() {
    this.closed = true;
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.refsWatcher?.close();
    this.headWatcher?.close();
    this.configWatcher?.close();
    this.removeAllListeners();
  }
}
