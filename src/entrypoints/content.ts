import {
  GET_PAGE_INFO,
  type PageInfo,
  SET_PULU_FORCE_JIANPU,
  type SetPuluForceJianpuMessage,
  type SetPuluForceJianpuResponse,
} from '@/utils/messages';
import { PULU_FORCE_JIANPU_FLAG_KEY } from '@/utils/pulu-force';
import { getSettings } from '@/utils/settings';
import { findSupportedSite, isPuluOrigin } from '@/utils/sites';

function syncPuluForceJianpuFlag() {
  if (!isPuluOrigin(location.href)) {
    return;
  }

  void getSettings()
    .then((settings) => {
      try {
        localStorage.setItem(
          PULU_FORCE_JIANPU_FLAG_KEY,
          settings.puluForceJianpu ? '1' : '0',
        );
      } catch {
        // localStorage 不可用时忽略，MAIN world 脚本会按默认值处理。
      }
    })
    .catch(() => {
      // 读取设置失败时忽略，不影响页面本身。
    });
}

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_start',
  main() {
    syncPuluForceJianpuFlag();

    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === GET_PAGE_INFO) {
        sendResponse({
          title: document.title,
          url: location.href,
          siteId: findSupportedSite(location.href)?.id ?? null,
        } satisfies PageInfo);
        return;
      }

      if (message?.type === SET_PULU_FORCE_JIANPU) {
        const { enabled, reload = true } = message as SetPuluForceJianpuMessage;
        const supported = isPuluOrigin(location.href);

        if (supported) {
          try {
            localStorage.setItem(
              PULU_FORCE_JIANPU_FLAG_KEY,
              enabled ? '1' : '0',
            );
          } catch {
            sendResponse({ ok: false } satisfies SetPuluForceJianpuResponse);
            return;
          }

          if (reload) {
            window.setTimeout(() => location.reload(), 50);
          }
        }

        sendResponse({ ok: supported } satisfies SetPuluForceJianpuResponse);
      }
    });
  },
});
