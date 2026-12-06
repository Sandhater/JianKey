export const GET_PAGE_INFO = 'jiankey:get-page-info' as const;

export interface PageInfo {
  title: string;
  url: string;
}

export interface GetPageInfoMessage {
  type: typeof GET_PAGE_INFO;
}
