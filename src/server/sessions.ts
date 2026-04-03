import { Database } from 'bun:sqlite';
import { join } from 'node:path';

const DB_PATH = process.env.SESSION_DB_PATH || '/home/cheta/tmp/session_audit.db';

interface SessionSummary {
  session_id: string;
  tool: string;
  prompt_count: number;
  first_seen: string;
  last_seen: string;
  project_path: string | null;
  frustration_count: number;
  avg_tokens: number;
}

interface SessionPrompt {
  id: number;
  tool: string;
  prompt: string;
  timestamp: string;
  session_id: string;
  project_path: string | null;
  token_estimate: number | null;
  file_path: string | null;
  frustration_patterns: string[];
}

interface SessionTimeline {
  session_id: string;
  tool: string;
  project_path: string | null;
  first_seen: string;
  last_seen: string;
  prompt_count: number;
  frustration_count: number;
  prompts: SessionPrompt[];
}

let dbCache: Database | null = null;

function getDb(): Database {
  if (!dbCache) {
    try {
      dbCache = new Database(DB_PATH, { readonly: true });
    } catch {
      throw new Error(`Session database not found at ${DB_PATH}`);
    }
  }
  return dbCache;
}

export function getSessionSummaries(limit = 50, offset = 0, tool?: string): SessionSummary[] {
  const db = getDb();
  const toolFilter = tool ? 'AND up.tool = ?' : '';
  const params = tool ? [tool, limit, offset] : [limit, offset];

  const rows = db.query(`
    SELECT 
      up.session_id,
      up.tool,
      COUNT(*) as prompt_count,
      MIN(up.timestamp) as first_seen,
      MAX(up.timestamp) as last_seen,
      MAX(up.project_path) as project_path,
      COALESCE(SUM(CASE WHEN ff.id IS NOT NULL THEN 1 ELSE 0 END), 0) as frustration_count,
      COALESCE(AVG(up.token_estimate), 0) as avg_token_size
    FROM user_prompts up
    LEFT JOIN frustration_flags ff ON up.id = ff.prompt_id
    ${toolFilter}
    GROUP BY up.session_id, up.tool
    ORDER BY MAX(up.timestamp) DESC
    LIMIT ? OFFSET ?
  `).all(...params) as any[];

  return rows.map(r => ({
    session_id: r.session_id,
    tool: r.tool,
    prompt_count: r.prompt_count,
    first_seen: r.first_seen,
    last_seen: r.last_seen,
    project_path: r.project_path,
    frustration_count: r.frustration_count,
    avg_tokens: Math.round(r.avg_token_size)
  }));
}

export function getSessionTimeline(sessionId: string): SessionTimeline | null {
  const db = getDb();

  // Get session metadata
  const meta = db.query(`
    SELECT 
      session_id,
      tool,
      MAX(project_path) as project_path,
      MIN(timestamp) as first_seen,
      MAX(timestamp) as last_seen,
      COUNT(*) as prompt_count
    FROM user_prompts
    WHERE session_id = ?
    GROUP BY session_id, tool
  `).get(sessionId) as any;

  if (!meta) return null;

  // Get prompts with frustration flags
  const prompts = db.query(`
    SELECT 
      up.id,
      up.tool,
      up.prompt,
      up.timestamp,
      up.session_id,
      up.project_path,
      up.token_estimate,
      up.file_path
    FROM user_prompts up
    WHERE up.session_id = ?
    ORDER BY up.timestamp ASC
  `).all(sessionId) as any[];

  // Get frustration patterns per prompt
  const frustrationMap = new Map<number, string[]>();
  const flags = db.query(`
    SELECT prompt_id, pattern FROM frustration_flags WHERE prompt_id IN (
      SELECT id FROM user_prompts WHERE session_id = ?
    )
  `).all(sessionId) as any[];

  for (const flag of flags) {
    if (!frustrationMap.has(flag.prompt_id)) {
      frustrationMap.set(flag.prompt_id, []);
    }
    frustrationMap.get(flag.prompt_id)!.push(flag.pattern);
  }

  // Count frustrations
  const frustrationCount = db.query(`
    SELECT COUNT(DISTINCT up.id) as count
    FROM user_prompts up
    INNER JOIN frustration_flags ff ON up.id = ff.prompt_id
    WHERE up.session_id = ?
  `).get(sessionId) as any;

  return {
    session_id: meta.session_id,
    tool: meta.tool,
    project_path: meta.project_path,
    first_seen: meta.first_seen,
    last_seen: meta.last_seen,
    prompt_count: meta.prompt_count,
    frustration_count: frustrationCount?.count || 0,
    prompts: prompts.map(p => ({
      id: p.id,
      tool: p.tool,
      prompt: p.prompt,
      timestamp: p.timestamp,
      session_id: p.session_id,
      project_path: p.project_path,
      token_estimate: p.token_estimate,
      file_path: p.file_path,
      frustration_patterns: frustrationMap.get(p.id) || []
    }))
  };
}

export function getSessionStats(): Record<string, any> {
  const db = getDb();

  const toolStats = db.query(`
    SELECT tool, total_prompts, frustrated_count, avg_token_size, last_updated
    FROM tool_behavior_stats
    ORDER BY total_prompts DESC
  `).all() as any[];

  // Transform to frontend-expected shape: { tool, count, frustration_rate }
  const transformedToolStats = toolStats.map((t: any) => ({
    tool: t.tool,
    count: t.total_prompts,
    frustration_rate: t.total_prompts > 0
      ? parseFloat(((t.frustrated_count / t.total_prompts) * 100).toFixed(1))
      : 0
  }));

  const totalSessions = db.query(`
    SELECT COUNT(DISTINCT session_id) as count FROM user_prompts
  `).get() as any;

  const totalPrompts = db.query(`
    SELECT COUNT(*) as count FROM user_prompts
  `).get() as any;

  const totalFrustrations = db.query(`
    SELECT COUNT(DISTINCT prompt_id) as count FROM frustration_flags
  `).get() as any;

  const projectsList = db.query(`
    SELECT DISTINCT project_path FROM user_prompts WHERE project_path IS NOT NULL
  `).all() as any[];

  return {
    total_sessions: totalSessions.count,
    total_prompts: totalPrompts.count,
    total_frustrations: totalFrustrations.count,
    tool_stats: transformedToolStats,
    projects: projectsList.map(p => p.project_path).filter(Boolean)
  };
}

export function searchSessions(query: string, limit = 20): SessionPrompt[] {
  const db = getDb();
  const rows = db.query(`
    SELECT 
      up.id, up.tool, up.prompt, up.timestamp, up.session_id,
      up.project_path, up.token_estimate, up.file_path
    FROM user_prompts up
    WHERE up.prompt LIKE ?
    ORDER BY up.timestamp DESC
    LIMIT ?
  `).all(`%${query}%`, limit) as any[];

  // Get frustration for each
  const results: SessionPrompt[] = rows.map(p => {
    const flags = db.query(`
      SELECT pattern FROM frustration_flags WHERE prompt_id = ?
    `).all(p.id) as any[];
    return {
      id: p.id,
      tool: p.tool,
      prompt: p.prompt,
      timestamp: p.timestamp,
      session_id: p.session_id,
      project_path: p.project_path,
      token_estimate: p.token_estimate,
      file_path: p.file_path,
      frustration_patterns: flags.map(f => f.pattern)
    };
  });

  return results;
}
