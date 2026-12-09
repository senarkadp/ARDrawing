import Storage from 'expo-sqlite/kv-store';

import { AppSettings, DEFAULT_SETTINGS } from '@/types';

const KEY = 'tracear.settings.v1';

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await Storage.getItemAsync(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await Storage.setItemAsync(KEY, JSON.stringify(settings));
}

export async function resetSettings(): Promise<AppSettings> {
  await Storage.removeItemAsync(KEY);
  return DEFAULT_SETTINGS;
}
