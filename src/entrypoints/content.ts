import {
  APPLY_PULU_FLAT_TO_SHARP,
  type ApplyPuluFlatToSharpMessage,
  DOWNLOAD_PULU_MUSICXML,
  type DownloadPuluMusicXmlResponse,
  GET_PAGE_INFO,
  type PageInfo,
  SET_PULU_FORCE_JIANPU,
  type SetPuluForceJianpuMessage,
  type SetPuluSettingResponse,
} from '@/utils/messages';
import {
  PULU_DOWNLOAD_MUSICXML_REQUEST,
  PULU_DOWNLOAD_MUSICXML_RESULT,
  PULU_FLAT_TO_SHARP_PAGE_EVENT,
  PULU_FORCE_JIANPU_FLAG_KEY,
  type PuluFlatToSharpAction,
} from '@/utils/pulu-force';
import { getSettings } from '@/utils/settings';
import { findSupportedSite, isPuluOrigin } from '@/utils/sites';

function syncPuluFlags() {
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

function setLocalFlag(key: string, enabled: boolean): boolean {
  try {
    localStorage.setItem(key, enabled ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}

function requestPuluMusicXmlDownload(): Promise<DownloadPuluMusicXmlResponse> {
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return new Promise((resolve) => {
    let timer = 0;

    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== location.origin) {
        return;
      }

      const data = event.data as {
        type?: string;
        requestId?: string;
        ok?: boolean;
        filename?: string;
        error?: string;
      };

      if (
        data?.type !== PULU_DOWNLOAD_MUSICXML_RESULT ||
        data.requestId !== requestId
      ) {
        return;
      }

      cleanup();
      resolve({
        ok: Boolean(data.ok),
        filename: data.filename,
        error: data.error,
      });
    };

    window.addEventListener('message', onMessage);
    window.postMessage(
      { type: PULU_DOWNLOAD_MUSICXML_REQUEST, requestId },
      location.origin,
    );

    timer = window.setTimeout(() => {
      cleanup();
      resolve({ ok: false, error: '下载请求超时，请刷新页面后重试。' });
    }, 10000);
  });
}

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_start',
  main() {
    syncPuluFlags();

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
        if (!isPuluOrigin(location.href)) {
          sendResponse({ ok: false } satisfies SetPuluSettingResponse);
          return;
        }

        const { enabled, reload = true } = message as SetPuluForceJianpuMessage;

        if (!setLocalFlag(PULU_FORCE_JIANPU_FLAG_KEY, enabled)) {
          sendResponse({ ok: false } satisfies SetPuluSettingResponse);
          return;
        }

        sendResponse({ ok: true } satisfies SetPuluSettingResponse);

        if (reload) {
          window.setTimeout(() => location.reload(), 50);
        }
        return;
      }

      if (message?.type === APPLY_PULU_FLAT_TO_SHARP) {
        if (!isPuluOrigin(location.href)) {
          sendResponse({ ok: false } satisfies SetPuluSettingResponse);
          return;
        }

        const { action } = message as ApplyPuluFlatToSharpMessage;
        const normalized: PuluFlatToSharpAction =
          action === 'restore' ? 'restore' : 'convert';

        window.postMessage(
          {
            type: PULU_FLAT_TO_SHARP_PAGE_EVENT,
            action: normalized,
          },
          location.origin,
        );

        sendResponse({ ok: true } satisfies SetPuluSettingResponse);
        return;
      }

      if (message?.type === DOWNLOAD_PULU_MUSICXML) {
        if (!isPuluOrigin(location.href)) {
          sendResponse({
            ok: false,
            error: '当前页面不是 PULU 页面。',
          } satisfies DownloadPuluMusicXmlResponse);
          return;
        }

        void requestPuluMusicXmlDownload().then((response) => {
          sendResponse(response satisfies DownloadPuluMusicXmlResponse);
        });
        return true;
      }
    });
  },
});
