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

export const PULU_SHEET_HOST = 'pulu.kugou.com';
const PULU_SHEET_PATH_PREFIX = '/sheet/';

export function isPuluOrigin(url: string | null | undefined): boolean {
  if (!url) {
    return false;
  }

  try {
    const parsed = new URL(url);

    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.hostname === PULU_SHEET_HOST
    );
  } catch {
    return false;
  }
}

function isPuluSheetUrl(url: string | null | undefined): boolean {
  if (!url) {
    return false;
  }

  try {
    const parsed = new URL(url);

    return (
      isPuluOrigin(url) && parsed.pathname.startsWith(PULU_SHEET_PATH_PREFIX)
    );
  } catch {
    return false;
  }
}

/**
 * 插件支持的网站及其功能。
 * 后续接入新网站时，在此追加配置即可。
 */
export const SUPPORTED_SITES: readonly SupportedSite[] = [
  {
    id: 'pulu-sheet',
    name: 'PULU 曲谱',
    matches: isPuluSheetUrl,
    features: [
      {
        // 修正 PULU 网页端把钢琴 AI 独奏谱渲染成五线谱的问题。
        id: 'force-jianpu',
        name: '钢琴简谱',
        description: '强制固定调显示',
        symbol: '1=C',
        control: 'switch',
      },
      {
        // 将降半音（♭）及和弦根音改写为等音升半音（♯）。
        id: 'flat-to-sharp',
        name: '变音记号',
        description: '降半音 → 升半音',
        symbol: '♭ → ♯',
        control: 'action',
        actionLabel: '转为升号',
        secondaryActionLabel: '恢复降号',
      },
      {
        // 下载当前页面加载的原始 MusicXML。
        id: 'download-musicxml',
        name: 'MusicXML',
        description: '下载当前曲谱',
        symbol: 'XML',
        control: 'action',
        actionLabel: '下载 MusicXML',
      },
    ],
  },
];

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
