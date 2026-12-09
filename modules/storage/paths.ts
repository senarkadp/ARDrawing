import { Directory, File, Paths } from 'expo-file-system';

/** Root folder for everything TraceAR keeps on the device. */
export function projectsRoot(): Directory {
  const dir = new Directory(Paths.document, 'projects');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function projectDir(projectId: string): Directory {
  const dir = new Directory(projectsRoot(), projectId);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function screenshotsDir(): Directory {
  const dir = new Directory(Paths.document, 'screenshots');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function tempDir(): Directory {
  const dir = new Directory(Paths.cache, 'tracear-tmp');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** Copy any local URI into `dir` under `name`, replacing an older file. */
export async function copyInto(sourceUri: string, dir: Directory, name: string): Promise<File> {
  const target = new File(dir, name);
  if (target.exists) target.delete();
  await new File(sourceUri).copy(target);
  return target;
}

export async function writeBytes(dir: Directory, name: string, bytes: Uint8Array): Promise<File> {
  const target = new File(dir, name);
  if (target.exists) target.delete();
  target.create();
  await target.write(bytes);
  return target;
}

export function deleteIfExists(uri: string | null | undefined): void {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Ignore: file already gone.
  }
}

export function deleteProjectFiles(projectId: string): void {
  const dir = new Directory(projectsRoot(), projectId);
  if (dir.exists) dir.delete();
}

/** Cache-busting suffix so <Image> reloads a file that was overwritten in place. */
export function withVersion(uri: string, version: number): string {
  return `${uri}${uri.includes('?') ? '&' : '?'}v=${version}`;
}

export function stripVersion(uri: string): string {
  const i = uri.indexOf('?');
  return i === -1 ? uri : uri.slice(0, i);
}
