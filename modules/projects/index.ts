import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_SESSION,
  ImageAdjustments,
  Project,
  TracingSession,
} from '@/types';

export interface ProjectRow {
  id: string;
  name: string;
  original_uri: string;
  original_width: number;
  original_height: number;
  working_uri: string;
  working_width: number;
  working_height: number;
  tracing_uri: string | null;
  tracing_width: number | null;
  tracing_height: number | null;
  adjustments: string;
  session: string;
  created_at: number;
  updated_at: number;
  last_opened_at: number | null;
  session_count: number;
}

function parse<T extends object>(raw: string, fallback: T): T {
  try {
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export function rowToProject(row: ProjectRow): Project {
  const session = parse<TracingSession>(row.session, DEFAULT_SESSION);
  return {
    id: row.id,
    name: row.name,
    originalUri: row.original_uri,
    originalWidth: row.original_width,
    originalHeight: row.original_height,
    workingUri: row.working_uri,
    workingWidth: row.working_width,
    workingHeight: row.working_height,
    tracingUri: row.tracing_uri,
    tracingWidth: row.tracing_width,
    tracingHeight: row.tracing_height,
    adjustments: parse<ImageAdjustments>(row.adjustments, DEFAULT_ADJUSTMENTS),
    session: {
      ...session,
      transform: { ...DEFAULT_SESSION.transform, ...session.transform },
      anchored: { ...DEFAULT_SESSION.anchored, ...session.anchored },
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastOpenedAt: row.last_opened_at,
    sessionCount: row.session_count,
  };
}

export function projectToParams(p: Project) {
  return [
    p.id,
    p.name,
    p.originalUri,
    p.originalWidth,
    p.originalHeight,
    p.workingUri,
    p.workingWidth,
    p.workingHeight,
    p.tracingUri,
    p.tracingWidth,
    p.tracingHeight,
    JSON.stringify(p.adjustments),
    JSON.stringify(p.session),
    p.createdAt,
    p.updatedAt,
    p.lastOpenedAt,
    p.sessionCount,
  ] as const;
}

export function newProjectId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `p_${Date.now().toString(36)}_${rand}`;
}

export function defaultProjectName(date = new Date()): string {
  const d = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const t = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return `Tracing ${d}, ${t}`;
}

/** The image that should be shown in AR: the exported tracing, or the working image. */
export function displayImageFor(p: Project): { uri: string; width: number; height: number } {
  if (p.tracingUri && p.tracingWidth && p.tracingHeight) {
    return { uri: p.tracingUri, width: p.tracingWidth, height: p.tracingHeight };
  }
  return { uri: p.workingUri, width: p.workingWidth, height: p.workingHeight };
}
