import { browser } from 'wxt/browser';

export interface Settings {
  greeting: string;
}

export const DEFAULT_SETTINGS: Settings = {
  greeting: '你好，JianKey',
};

const STORAGE_KEY = 'settings';

export async function getSettings(): Promise<Settings> {
  const result = await browser.storage.local.get(STORAGE_KEY);
  const stored = result[STORAGE_KEY] as Partial<Settings> | undefined;

  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY]: settings });
}
