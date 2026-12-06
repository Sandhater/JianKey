import { GET_PAGE_INFO, type PageInfo } from '@/utils/messages';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_idle',
  main() {
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === GET_PAGE_INFO) {
        sendResponse({
          title: document.title,
          url: location.href,
        } satisfies PageInfo);
      }
    });
  },
});
