import { useCallback, useEffect, useState } from 'react';

import { loadSettings, resetSettings, saveSettings } from '@/modules/storage';
import { AppSettings, DEFAULT_SETTINGS } from '@/types';

type Listener = (s: AppSettings) => void;
const listeners = new Set<Listener>();
let current: AppSettings | null = null;

/** App-wide settings persisted in SQLite key-value storage. */
export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(current ?? DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(current != null);

  useEffect(() => {
    const l: Listener = (s) => setSettings(s);
    listeners.add(l);
    if (!current) {
      loadSettings().then((s) => {
        current = s;
        listeners.forEach((fn) => fn(s));
        setLoaded(true);
      });
    }
    return () => {
      listeners.delete(l);
    };
  }, []);

  const update = useCallback(async (patch: Partial<AppSettings>) => {
    const next = { ...(current ?? DEFAULT_SETTINGS), ...patch };
    current = next;
    listeners.forEach((fn) => fn(next));
    await saveSettings(next);
  }, []);

  const reset = useCallback(async () => {
    const next = await resetSettings();
    current = next;
    listeners.forEach((fn) => fn(next));
  }, []);

  return { settings, loaded, update, reset };
}
