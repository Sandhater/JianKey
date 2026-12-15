import type { SupportedSiteId } from '@/utils/sites';

export const GET_PAGE_INFO = 'jiankey:get-page-info' as const;
export const SET_PULU_FORCE_JIANPU = 'jiankey:set-pulu-force-jianpu' as const;
export const APPLY_PULU_FLAT_TO_SHARP =
  'jiankey:apply-pulu-flat-to-sharp' as const;
export const DOWNLOAD_PULU_MUSICXML = 'jiankey:download-pulu-musicxml' as const;

export interface PageInfo {
  title: string;
  url: string;
  /** 命中的支持网站 ID，未命中时为 null。 */
  siteId: SupportedSiteId | null;
}

export interface GetPageInfoMessage {
  type: typeof GET_PAGE_INFO;
}

export interface SetPuluForceJianpuMessage {
  type: typeof SET_PULU_FORCE_JIANPU;
  enabled: boolean;
  /** 写入标记后是否自动刷新页面，默认 true。 */
  reload?: boolean;
}

export interface ApplyPuluFlatToSharpMessage {
  type: typeof APPLY_PULU_FLAT_TO_SHARP;
  action: 'convert' | 'restore';
}

export interface DownloadPuluMusicXmlMessage {
  type: typeof DOWNLOAD_PULU_MUSICXML;
}

export interface DownloadPuluMusicXmlResponse {
  ok: boolean;
  filename?: string;
  error?: string;
}

export interface SetPuluSettingResponse {
  ok: boolean;
}
