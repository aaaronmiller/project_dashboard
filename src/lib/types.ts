// Project Monitor Dashboard - Shared Types

export type ProjectStatus = 'CLEAN' | 'DIRTY' | 'CONFLICT' | 'NO_REMOTE' | 'NOT_A_REPO';

export interface ChangedFile {
  path: string;
  status: string; // '1'=M, '2'=A, '3'=D, '4'=R, '5'=Type, '?'=U, 'u'=Unmerged
  statusText: string;
}

export interface GitStatus {
  currentBranch: string;
  branches: string[];
  remoteBranches: string[];
  aheadCount: number;
  behindCount: number;
  trackedChanges: number;
  untrackedCount: number;
  hasConflicts: boolean;
  commitCount: number;
  lastCommitMessage: string;
  hasRemote: boolean;
  remoteUrl: string | null;
  changedFiles: ChangedFile[];
}

export interface Project {
  name: string;
  fullPath: string;
  fileCount: number;
  folderSize: number;
  hasNodeModules: boolean;
  nodeModulesSize: number;
  lastModified: string; // ISO 8601
  isGitRepo: boolean;
  gitStatus: GitStatus | null;
  statusLabel: ProjectStatus;
}

export interface GitActionResult {
  success: boolean;
  message: string;
  action?: 'pushed_to_main' | 'pushed_to_new_branch' | 'conflict_detected' | 'no_remote' | 'error';
  branchName?: string;
  newBranchCreated?: boolean;
  commitHash?: string;
  errorDetails?: string;
}

export interface BranchListResponse {
  branches: string[];
  current: string;
  remoteBranches: string[];
}

export interface ScanRequest {
  path: string;
}

// Frontend-specific store types (not part of API contract)
export interface ProjectStore extends Project {
  isExpanded?: boolean;
  isLoading?: boolean;
  error?: string;
  pushResult?: GitActionResult;
  commitResult?: GitActionResult;
}
