// API client for ProjectRadar backend

const API_BASE = '/api';

async function readApiError(response: Response, fallback: string): Promise<Error> {
  try {
    const error = await response.json();
    return new Error(error.message || fallback);
  } catch {
    return new Error(fallback);
  }
}

export async function scanProjects(path: string): Promise<any[]> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE}/scan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ path })
    });
  } catch {
    throw new Error('Network error while scanning projects');
  }

  if (!response.ok) {
    throw await readApiError(response, 'Scan failed');
  }

  return response.json();
}

export async function scanProjectsStream(
  path: string,
  handlers: {
    onStart?: (total: number) => void;
    onProject?: (project: any, completed: number, total: number) => void;
    onError?: (error: { path: string; error: string }, completed: number, total: number) => void;
    onDone?: (total: number) => void;
  }
): Promise<void> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE}/scan-stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ path })
    });
  } catch {
    throw new Error('Network error while streaming project scan');
  }

  if (!response.ok) {
    throw await readApiError(response, 'Stream scan failed');
  }

  if (!response.body) {
    throw new Error('No stream response body available');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);

      if (event.type === 'start') {
        handlers.onStart?.(event.total);
      }

      if (event.type === 'project') {
        handlers.onProject?.(event.project, event.completed, event.total);
      }

      if (event.type === 'error') {
        handlers.onError?.({ path: event.path, error: event.error }, event.completed, event.total);
      }

      if (event.type === 'done') {
        handlers.onDone?.(event.total);
      }
    }
  }
}

export async function getBranches(path: string): Promise<any> {
  const url = new URL(`${API_BASE}/git/branches`, window.location.origin);
  url.searchParams.set('path', path);

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw await readApiError(response, 'Failed to get branches');
  }

  return response.json();
}

export async function commitChanges(data: {
  path: string;
  message: string;
  includeUntracked: boolean;
}): Promise<any> {
  const response = await fetch(`${API_BASE}/git/commit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    throw await readApiError(response, 'Commit failed');
  }

  return response.json();
}

export async function pushBranch(data: {
  path: string;
  branch: string;
}): Promise<any> {
  const response = await fetch(`${API_BASE}/git/push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    throw await readApiError(response, 'Push failed');
  }

  return response.json();
}

export async function commitAndPush(data: {
  path: string;
  message: string;
  branch: string;
  includeUntracked?: boolean;
}): Promise<any> {
  const response = await fetch(`${API_BASE}/git/commit-push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    throw await readApiError(response, 'Commit-push failed');
  }

  return response.json();
}

export async function pushToNewBranch(path: string, branchName: string): Promise<any> {
  const response = await fetch(`${API_BASE}/git/push-new-branch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ path, branchName })
  });

  if (!response.ok) {
    throw await readApiError(response, 'Push to new branch failed');
  }

  return response.json();
}

export async function fetchRemote(path: string): Promise<any> {
  const response = await fetch(`${API_BASE}/git/fetch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ path })
  });

  if (!response.ok) {
    throw await readApiError(response, 'Fetch failed');
  }

  return response.json();
}

export async function syncProject(path: string): Promise<any> {
  const response = await fetch(`${API_BASE}/git/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ path })
  });

  if (!response.ok) {
    throw await readApiError(response, 'Sync failed');
  }

  return response.json();
}

// --- Bulk Operations ---

export async function bulkFetch(paths: string[]): Promise<Record<string, any>> {
  const results: Record<string, any> = {};
  for (const path of paths) {
    try {
      results[path] = await fetchRemote(path);
    } catch (err) {
      results[path] = { success: false, message: err instanceof Error ? err.message : 'Fetch failed' };
    }
  }
  return results;
}

export async function bulkPush(paths: string[]): Promise<Record<string, any>> {
  const results: Record<string, any> = {};
  for (const path of paths) {
    try {
      results[path] = await pushBranch({ path, branch: '' });
    } catch (err) {
      results[path] = { success: false, message: err instanceof Error ? err.message : 'Push failed' };
    }
  }
  return results;
}
