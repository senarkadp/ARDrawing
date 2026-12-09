import { useCallback, useEffect, useRef, useState } from 'react';

import {
  GeometryOp,
  applyGeometry,
  cleanupUnreferenced,
  exportTracingImage,
} from '@/services/imageService';
import { getProject, updateProject } from '@/services/projectService';
import { CropRect, DEFAULT_ADJUSTMENTS, ImageAdjustments, ImageInfo, Project } from '@/types';

interface Snapshot {
  working: ImageInfo;
  adjustments: ImageAdjustments;
}

const MAX_HISTORY = 20;

/**
 * State and actions for the image preparation screen.
 * Geometry edits (crop, 90° rotate, flip) create a new working file;
 * everything else is a live, non-destructive Skia adjustment.
 */
export function useImageEditor(projectId: string | undefined) {
  const [project, setProject] = useState<Project | null>(null);
  const [working, setWorking] = useState<ImageInfo | null>(null);
  const [adjustments, setAdjustments] = useState<ImageAdjustments>(DEFAULT_ADJUSTMENTS);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const history = useRef<Snapshot[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    getProject(projectId).then((p) => {
      if (!alive || !p) return;
      setProject(p);
      setWorking({ uri: p.workingUri, width: p.workingWidth, height: p.workingHeight });
      setAdjustments(p.adjustments);
    });
    return () => {
      alive = false;
    };
  }, [projectId]);

  const pushHistory = useCallback(() => {
    if (!working) return;
    history.current = [...history.current, { working, adjustments }].slice(-MAX_HISTORY);
    setCanUndo(true);
  }, [working, adjustments]);

  // Persist adjustments shortly after the user stops dragging a slider.
  const persistAdjustments = useCallback(
    (next: ImageAdjustments) => {
      if (!projectId) return;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        updateProject(projectId, { adjustments: next }).catch(() => undefined);
      }, 400);
    },
    [projectId],
  );

  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    },
    [],
  );

  const setAdjustment = useCallback(
    <K extends keyof ImageAdjustments>(key: K, value: ImageAdjustments[K]) => {
      setAdjustments((prev) => {
        const next = { ...prev, [key]: value };
        persistAdjustments(next);
        return next;
      });
    },
    [persistAdjustments],
  );

  /** Call once when a slider drag starts so undo restores the pre-drag value. */
  const beginAdjustment = useCallback(() => pushHistory(), [pushHistory]);

  const runGeometry = useCallback(
    async (op: GeometryOp, label: string) => {
      if (!projectId || !working) return;
      setBusy(label);
      setError(null);
      try {
        pushHistory();
        const next = await applyGeometry(projectId, working, op);
        setWorking(next);
        await updateProject(projectId, {
          workingUri: next.uri,
          workingWidth: next.width,
          workingHeight: next.height,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [projectId, working, pushHistory],
  );

  const crop = useCallback((rect: CropRect) => runGeometry({ type: 'crop', rect }, 'Cropping…'), [runGeometry]);
  const rotate90 = useCallback(
    (dir: 'left' | 'right') => runGeometry({ type: 'rotate', degrees: dir === 'left' ? -90 : 90 }, 'Rotating…'),
    [runGeometry],
  );
  const flip = useCallback(
    (axis: 'horizontal' | 'vertical') => runGeometry({ type: 'flip', axis }, 'Flipping…'),
    [runGeometry],
  );

  const undo = useCallback(async () => {
    const prev = history.current.pop();
    setCanUndo(history.current.length > 0);
    if (!prev || !projectId) return;
    setWorking(prev.working);
    setAdjustments(prev.adjustments);
    await updateProject(projectId, {
      workingUri: prev.working.uri,
      workingWidth: prev.working.width,
      workingHeight: prev.working.height,
      adjustments: prev.adjustments,
    });
  }, [projectId]);

  /** Back to the untouched imported photo with default adjustments. */
  const resetAll = useCallback(async () => {
    if (!project || !projectId) return;
    pushHistory();
    const base: ImageInfo = {
      uri: project.originalUri,
      width: project.originalWidth,
      height: project.originalHeight,
    };
    const next = { ...DEFAULT_ADJUSTMENTS, opacity: adjustments.opacity };
    setWorking(base);
    setAdjustments(next);
    await updateProject(projectId, {
      workingUri: base.uri,
      workingWidth: base.width,
      workingHeight: base.height,
      adjustments: next,
    });
  }, [project, projectId, adjustments.opacity, pushHistory]);

  /** Renders the final tracing image and saves the project. */
  const finish = useCallback(async (): Promise<Project | null> => {
    if (!projectId || !working) return null;
    setBusy('Preparing tracing image…');
    setError(null);
    try {
      const out = await exportTracingImage(projectId, working.uri, adjustments);
      const current = await getProject(projectId);
      const patch: Partial<Project> = {
        adjustments,
        tracingUri: out.uri,
        tracingWidth: out.width,
        tracingHeight: out.height,
      };
      if (current) patch.session = { ...current.session, opacity: adjustments.opacity };
      const saved = await updateProject(projectId, patch);
      if (saved) {
        cleanupUnreferenced(
          [saved.originalUri, saved.workingUri, saved.tracingUri, ...history.current.map((h) => h.working.uri)],
          projectId,
        );
        setProject(saved);
      }
      return saved;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      throw e;
    } finally {
      setBusy(null);
    }
  }, [projectId, working, adjustments]);

  return {
    project,
    working,
    adjustments,
    setAdjustment,
    beginAdjustment,
    crop,
    rotate90,
    flip,
    undo,
    canUndo,
    resetAll,
    finish,
    busy,
    error,
  };
}
