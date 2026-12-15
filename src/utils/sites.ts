import { PULU_SITE } from '@/pulu/site';

export type SupportedSiteId = 'pulu-sheet';

export type SiteFeature =
  | {
      id: string;
      name: string;
      description: string;
      symbol: string;
      control: 'action';
      actionLabel: string;
      secondaryActionLabel?: string;
    }
  | {
      id: string;
      name: string;
      description: string;
      symbol: string;
      control: 'switch';
    };

export interface SupportedSite {
  id: SupportedSiteId;
  name: string;
  matches: (url: string | null | undefined) => boolean;
  features: readonly SiteFeature[];
}

/**
 * 插件支持的网站及其功能。
 * 后续接入新网站时，在此追加配置即可。
 */
export const SUPPORTED_SITES: readonly SupportedSite[] = [PULU_SITE];

export function findSupportedSite(
  url: string | null | undefined,
): SupportedSite | null {
  if (!url) {
    return null;
  }

  return SUPPORTED_SITES.find((site) => site.matches(url)) ?? null;
}

export function getSupportedSite(
  id: string | null | undefined,
): SupportedSite | null {
  if (!id) {
    return null;
  }

  return SUPPORTED_SITES.find((site) => site.id === id) ?? null;
}
