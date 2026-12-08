import { browser } from 'wxt/browser';

export interface Settings {
  greeting: string;
  /** 修正 PULU 网页端把钢琴 AI独奏谱渲染成五线谱的问题。 */
  puluForceJianpu: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  greeting: '你好，JianKey',
  puluForceJianpu: true,
};

const STORAGE_KEY = 'settings';

export async function getSettings(): Promise<Settings> {
  const result = await browser.storage.local.get(STORAGE_KEY);
  const stored = result[STORAGE_KEY] as Partial<Settings> | undefined;

  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const current = await getSettings();

  await browser.storage.local.set({
    [STORAGE_KEY]: { ...current, ...patch },
  });
}
