import { browser } from 'wxt/browser';
import { getSettings, isFeatureEnabled, isSiteEnabled } from '@/utils/settings';
import { normalizePuluNotationDirections } from './enharmonic';
import {
  APPLY_PULU_PITCH_NOTATION,
  type ApplyPuluPitchNotationMessage,
  DOWNLOAD_PULU_MUSICXML,
  type DownloadPuluMusicXmlResponse,
  GET_PULU_RENDER_STATE,
  PULU_CONTENT_SCRIPT_PROTOCOL_VERSION,
  PULU_DOWNLOAD_MUSICXML_REQUEST,
  PULU_DOWNLOAD_MUSICXML_RESULT,
  PULU_PITCH_NOTATION_PAGE_EVENT,
  PULU_RENDER_STATE_REQUEST,
  PULU_RENDER_STATE_RESULT,
  type PuluDownloadMusicXmlRequestMessage,
  type PuluDownloadMusicXmlResultMessage,
  type PuluPitchNotationAction,
  type PuluPitchNotationPageMessage,
  type PuluRenderStateResultMessage,
  SET_PULU_FORCE_JIANPU,
  type SetPuluForceJianpuMessage,
  type SetPuluSettingResponse,
} from './messages';
import {
  isPuluJianpuRenderedByDom,
  isPuluOrigin,
  PULU_FEATURE_DOWNLOAD_MUSICXML_ID,
  PULU_FEATURE_FORCE_JIANPU_ID,
  PULU_FEATURE_PITCH_NOTATION_ID,
  PULU_FORCE_JIANPU_FLAG_KEY,
  PULU_SITE,
} from './site';

function requestPuluRenderState(): Promise<boolean> {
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

      const data = event.data as Partial<PuluRenderStateResultMessage>;

      if (
        data.type !== PULU_RENDER_STATE_RESULT ||
        data.requestId !== requestId
      ) {
        return;
      }

      cleanup();
      resolve(data.jianpuRendered === true);
    };

    window.addEventListener('message', onMessage);
    window.postMessage(
      { type: PULU_RENDER_STATE_REQUEST, requestId },
      location.origin,
    );

    timer = window.setTimeout(() => {
      cleanup();
      resolve(isPuluJianpuRenderedByDom(document));
    }, 500);
  });
}

/** 结合网站启用状态与功能开关，判断某个功能当前是否可用。 */
async function isFeatureActive(featureId: string): Promise<boolean> {
  try {
    const settings = await getSettings();

    return (
      isSiteEnabled(settings, PULU_SITE.id) &&
      isFeatureEnabled(settings, PULU_SITE.id, featureId)
    );
  } catch {
    // 设置读取失败时保持默认可用，不影响页面本身。
    return true;
  }
}

function syncPuluFlags() {
  if (!isPuluOrigin(location.href)) {
    return;
  }

  void isFeatureActive(PULU_FEATURE_FORCE_JIANPU_ID)
    .then((active) => {
      try {
        localStorage.setItem(PULU_FORCE_JIANPU_FLAG_KEY, active ? '1' : '0');
      } catch {
        // localStorage 不可用时忽略，MAIN world 脚本会按默认值处理。
      }
    })
    .catch(() => {
      // 设置读取失败时忽略，不影响页面本身。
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

      const data = event.data as Partial<PuluDownloadMusicXmlResultMessage>;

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
      {
        type: PULU_DOWNLOAD_MUSICXML_REQUEST,
        requestId,
      } satisfies PuluDownloadMusicXmlRequestMessage,
      location.origin,
    );

    timer = window.setTimeout(() => {
      cleanup();
      resolve({ ok: false, error: '下载请求超时，请刷新页面后重试。' });
    }, 10000);
  });
}

export function installPuluBridge() {
  syncPuluFlags();

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === SET_PULU_FORCE_JIANPU) {
      if (!isPuluOrigin(location.href)) {
        sendResponse({ ok: false } satisfies SetPuluSettingResponse);
        return;
      }

      void isFeatureActive(PULU_FEATURE_FORCE_JIANPU_ID).then((active) => {
        if (!active) {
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
      });
      return true;
    }

    if (message?.type === APPLY_PULU_PITCH_NOTATION) {
      if (!isPuluOrigin(location.href)) {
        sendResponse({ ok: false } satisfies SetPuluSettingResponse);
        return;
      }

      void isFeatureActive(PULU_FEATURE_PITCH_NOTATION_ID).then((active) => {
        if (!active) {
          sendResponse({ ok: false } satisfies SetPuluSettingResponse);
          return;
        }

        const { action, directions } = message as ApplyPuluPitchNotationMessage;
        const normalized: PuluPitchNotationAction =
          action === 'restore' ? 'restore' : 'convert';

        window.postMessage(
          {
            type: PULU_PITCH_NOTATION_PAGE_EVENT,
            action: normalized,
            directions: normalizePuluNotationDirections(directions),
          } satisfies PuluPitchNotationPageMessage,
          location.origin,
        );

        sendResponse({ ok: true } satisfies SetPuluSettingResponse);
      });
      return true;
    }

    if (message?.type === DOWNLOAD_PULU_MUSICXML) {
      if (!isPuluOrigin(location.href)) {
        sendResponse({
          ok: false,
          error: '当前页面不是 PULU 页面。',
        } satisfies DownloadPuluMusicXmlResponse);
        return;
      }

      void isFeatureActive(PULU_FEATURE_DOWNLOAD_MUSICXML_ID)
        .then((active) => {
          if (!active) {
            return { ok: false } satisfies DownloadPuluMusicXmlResponse;
          }

          return requestPuluMusicXmlDownload();
        })
        .then((response) => {
          sendResponse(response);
        });
      return true;
    }

    if (message?.type === GET_PULU_RENDER_STATE) {
      void requestPuluRenderState().then((jianpuRendered) => {
        sendResponse({
          jianpuRendered,
          protocolVersion: PULU_CONTENT_SCRIPT_PROTOCOL_VERSION,
        });
      });
      return true;
    }
  });
}
