import type { SupportedSiteId } from '@/utils/sites';

export const GET_PAGE_INFO = 'jiankey:get-page-info' as const;

export interface PageInfo {
  title: string;
  url: string;
  /** 命中的支持网站 ID，未命中时为 null。 */
  siteId: SupportedSiteId | null;
}

export interface GetPageInfoMessage {
  type: typeof GET_PAGE_INFO;
}
