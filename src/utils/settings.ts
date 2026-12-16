import { browser } from 'wxt/browser';
import { SUPPORTED_SITES, type SupportedSiteId } from '@/utils/sites';

/** 单个网站的功能控制配置。 */
export interface SiteSettings {
  /** 是否在该网站上启用插件。 */
  enabled: boolean;
  /** 该网站上每个功能的开关，key 为功能 ID。 */
  features: Record<string, boolean>;
}

/**
 * 插件设置：控制插件在哪些网站上启动，
 * 以及每个已启用网站上可用的功能。
 */
export interface Settings {
  sites: Record<string, SiteSettings>;
}

function buildDefaultSiteSettings(): Record<string, SiteSettings> {
  return Object.fromEntries(
    SUPPORTED_SITES.map((site) => [
      site.id,
      {
        enabled: true,
        features: Object.fromEntries(site.features.map((f) => [f.id, true])),
      },
    ]),
  );
}

export const DEFAULT_SETTINGS: Settings = {
  sites: buildDefaultSiteSettings(),
};

function getDefaultSiteSettings(siteId: string): SiteSettings {
  return DEFAULT_SETTINGS.sites[siteId] ?? { enabled: true, features: {} };
}

/** 把已保存的设置和默认值合并，丢弃未知字段，保证结构完整。 */
export function normalizeSettings(stored: unknown): Settings {
  const rawSites = (stored as Partial<Settings> | undefined)?.sites;
  const sites: Record<string, SiteSettings> = {};

  for (const site of SUPPORTED_SITES) {
    const rawSite = rawSites?.[site.id];
    const defaultSite = getDefaultSiteSettings(site.id);
    const features: Record<string, boolean> = {};

    for (const feature of site.features) {
      features[feature.id] = rawSite?.features?.[feature.id] ?? true;
    }

    sites[site.id] = {
      enabled: rawSite?.enabled ?? defaultSite.enabled,
      features,
    };
  }

  return { sites };
}

export async function getSettings(): Promise<Settings> {
  const result = await browser.storage.local.get('settings');

  return normalizeSettings(result.settings);
}

export async function saveSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ settings: normalizeSettings(settings) });
}

/** 是否在某个网站上启用插件。 */
export function isSiteEnabled(
  settings: Settings,
  siteId: string | null | undefined,
): boolean {
  return settings.sites[siteId ?? '']?.enabled ?? true;
}

/** 某个网站上某个功能是否可用。 */
export function isFeatureEnabled(
  settings: Settings,
  siteId: string | null | undefined,
  featureId: string,
): boolean {
  return settings.sites[siteId ?? '']?.features?.[featureId] ?? true;
}

/** 更新某个网站的启用状态。 */
export async function setSiteEnabled(
  siteId: SupportedSiteId,
  enabled: boolean,
): Promise<Settings> {
  const settings = await getSettings();
  const site = settings.sites[siteId] ?? getDefaultSiteSettings(siteId);
  const next: Settings = {
    ...settings,
    sites: {
      ...settings.sites,
      [siteId]: { ...site, enabled },
    },
  };

  await saveSettings(next);

  return next;
}

/** 更新某个网站上某个功能的可用性。 */
export async function setFeatureEnabled(
  siteId: SupportedSiteId,
  featureId: string,
  enabled: boolean,
): Promise<Settings> {
  const settings = await getSettings();
  const site = settings.sites[siteId] ?? getDefaultSiteSettings(siteId);
  const next: Settings = {
    ...settings,
    sites: {
      ...settings.sites,
      [siteId]: {
        ...site,
        features: { ...site.features, [featureId]: enabled },
      },
    },
  };

  await saveSettings(next);

  return next;
}
