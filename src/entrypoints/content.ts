import { GET_PAGE_INFO, type PageInfo } from '@/utils/messages';
import { findSupportedSite } from '@/utils/sites';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_start',
  main() {
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === GET_PAGE_INFO) {
        sendResponse({
          title: document.title,
          url: location.href,
          siteId: findSupportedSite(location.href)?.id ?? null,
        } satisfies PageInfo);
      }
    });
  },
});
