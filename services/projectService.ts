import { ProjectRow, defaultProjectName, newProjectId, projectToParams, rowToProject } from '@/modules/projects';
import { copyInto, deleteProjectFiles, getDatabase, loadSettings, projectDir } from '@/modules/storage';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_SESSION,
  ImageAdjustments,
  ImageInfo,
  Project,
  TracingSession,
} from '@/types';

import { storeOriginal } from './imageService';

type Listener = () => void;
const listeners = new Set<Listener>();

/** Screens subscribe so lists refresh after any change. */
export function subscribeProjects(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => fn());
}

async function upsert(p: Project): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT OR REPLACE INTO projects (
      id, name, original_uri, original_width, original_height, working_uri, working_width, working_height,
      tracing_uri, tracing_width, tracing_height, adjustments, session,
      created_at, updated_at, last_opened_at, session_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [...projectToParams(p)],
  );
  notify();
}

export async function listProjects(): Promise<Project[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ProjectRow>('SELECT * FROM projects ORDER BY updated_at DESC');
  return rows.map(rowToProject);
}

export async function getProject(id: string): Promise<Project | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ProjectRow>('SELECT * FROM projects WHERE id = ?', [id]);
  return row ? rowToProject(row) : null;
}

/** Creates a project from a freshly picked or captured photo. */
export async function createProject(image: ImageInfo, name?: string): Promise<Project> {
  const id = newProjectId();
  const settings = await loadSettings();
  const original = await storeOriginal(id, image);
  // The working copy starts identical to the original.
  const working = await copyInto(original.uri, projectDir(id), `working-${Date.now()}.jpg`);
  const now = Date.now();
  const project: Project = {
    id,
    name: name?.trim() || defaultProjectName(),
    originalUri: original.uri,
    originalWidth: original.width,
    originalHeight: original.height,
    workingUri: working.uri,
    workingWidth: original.width,
    workingHeight: original.height,
    tracingUri: null,
    tracingWidth: null,
    tracingHeight: null,
    adjustments: { ...DEFAULT_ADJUSTMENTS, opacity: settings.defaultOpacity },
    session: { ...DEFAULT_SESSION, opacity: settings.defaultOpacity, mode: settings.defaultMode },
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: null,
    sessionCount: 0,
  };
  await upsert(project);
  return project;
}

export async function updateProject(id: string, patch: Partial<Project>): Promise<Project | null> {
  const current = await getProject(id);
  if (!current) return null;
  const next: Project = { ...current, ...patch, id, updatedAt: Date.now() };
  await upsert(next);
  return next;
}

export async function saveAdjustments(id: string, adjustments: ImageAdjustments) {
  return updateProject(id, { adjustments });
}

export async function saveSession(id: string, session: TracingSession) {
  return updateProject(id, { session });
}

export async function markOpened(id: string) {
  const p = await getProject(id);
  if (!p) return null;
  return updateProject(id, { lastOpenedAt: Date.now(), sessionCount: p.sessionCount + 1 });
}

export async function renameProject(id: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return getProject(id);
  return updateProject(id, { name: trimmed });
}

export async function duplicateProject(id: string): Promise<Project | null> {
  const src = await getProject(id);
  if (!src) return null;
  const newId = newProjectId();
  const dir = projectDir(newId);
  const original = await copyInto(src.originalUri, dir, 'original.jpg');
  const working = await copyInto(src.workingUri, dir, `working-${Date.now()}.jpg`);
  const tracing = src.tracingUri
    ? await copyInto(src.tracingUri, dir, `tracing-${Date.now()}.png`)
    : null;
  const now = Date.now();
  const copy: Project = {
    ...src,
    id: newId,
    name: `${src.name} (copy)`,
    originalUri: original.uri,
    workingUri: working.uri,
    tracingUri: tracing?.uri ?? null,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: null,
    sessionCount: 0,
  };
  await upsert(copy);
  return copy;
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM projects WHERE id = ?', [id]);
  deleteProjectFiles(id);
  notify();
}

export async function deleteAllProjects(): Promise<void> {
  const all = await listProjects();
  for (const p of all) deleteProjectFiles(p.id);
  const db = await getDatabase();
  await db.runAsync('DELETE FROM projects');
  notify();
}
