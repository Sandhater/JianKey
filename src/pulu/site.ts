import type { SiteFeature, SupportedSite } from '@/utils/sites';

export const PULU_SHEET_HOST = 'pulu.kugou.com';
export const PULU_SHEET_PATH_PREFIX = '/sheet/';
export const PULU_FORCE_JIANPU_FLAG_KEY = 'jiankey:pulu-force-jianpu';
export const PULU_PIANO_AI_SOLO_TYPE_NAME = 'AI独奏谱';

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

export function isPuluSheetUrl(url: string | null | undefined): boolean {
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

export function isPuluSheetPath(pathname: string): boolean {
  return pathname.startsWith('/sheet/') || pathname.startsWith('/m/sheet/');
}

export function isPuluDetailInfoUrl(rawUrl: string | URL): boolean {
  try {
    const url = new URL(String(rawUrl), location.href);

    return url.pathname.endsWith('/opern/v1/detail/info');
  } catch {
    return false;
  }
}

/** 判断当前页面的 SVG 是否已经渲染为简谱。 */
export function isPuluJianpuRenderedByDom(root: ParentNode): boolean {
  return (
    root.querySelector('#score_root text[font-family="OSMDJianpu"]') !== null
  );
}

export const PULU_FEATURE_FORCE_JIANPU_ID = 'force-jianpu';
export const PULU_FEATURE_PITCH_NOTATION_ID = 'pitch-notation';
export const PULU_FEATURE_DOWNLOAD_MUSICXML_ID = 'download-musicxml';

export const PULU_FEATURES: readonly SiteFeature[] = [
  {
    // 修正 PULU 网页端把钢琴 AI 独奏谱渲染成五线谱的问题。
    id: PULU_FEATURE_FORCE_JIANPU_ID,
    name: '钢琴简谱',
    description: '强制固定调显示',
    symbol: '1=C',
    control: 'switch',
  },
  {
    // 按所选相等音方向替换简谱与和弦的音高记法。
    id: PULU_FEATURE_PITCH_NOTATION_ID,
    name: '替换音高记法',
    description: '按相等音替换谱面记法',
    symbol: '♯ ↔ ♭',
    control: 'action',
    actionLabel: '替换记法',
    secondaryActionLabel: '恢复原谱',
  },
  {
    // 下载当前页面加载的原始 MusicXML。
    id: PULU_FEATURE_DOWNLOAD_MUSICXML_ID,
    name: 'MusicXML',
    description: '下载当前曲谱',
    symbol: 'XML',
    control: 'action',
    actionLabel: '下载 MusicXML',
  },
];

export const PULU_SITE: SupportedSite = {
  id: 'pulu-sheet',
  name: 'PULU 曲谱',
  matches: isPuluSheetUrl,
  features: PULU_FEATURES,
};
