import {
  forceJianpuInDetailPayload,
  isForceJianpuEnabled,
  isPuluDetailInfoUrl,
  isPuluSheetPath,
} from '@/utils/pulu-force';

type XhrGetter<T> = (this: XMLHttpRequest) => T;

function patchDetailText(text: string): string {
  try {
    const payload = JSON.parse(text) as unknown;

    return forceJianpuInDetailPayload(payload) ? JSON.stringify(payload) : text;
  } catch {
    return text;
  }
}

function shouldPatchNow(): boolean {
  return isPuluSheetPath(location.pathname) && isForceJianpuEnabled();
}

/**
 * PULU 网页端会优先使用详情接口里的 instruments 决定谱面类型。
 * 对钢琴 AI独奏谱，详情接口返回 instruments=3，网页端会错误地渲染成五线谱；
 * 这里在响应被业务代码读取前改成 4，让网页端按固定调简谱渲染。
 */
function installDetailInfoPatch() {
  if (typeof XMLHttpRequest === 'undefined') {
    return;
  }

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  const detailRequests = new WeakSet<XMLHttpRequest>();

  const responseTextGetter = Object.getOwnPropertyDescriptor(
    XMLHttpRequest.prototype,
    'responseText',
  )?.get as XhrGetter<string> | undefined;

  const responseGetter = Object.getOwnPropertyDescriptor(
    XMLHttpRequest.prototype,
    'response',
  )?.get as XhrGetter<unknown> | undefined;

  XMLHttpRequest.prototype.open = function (
    this: XMLHttpRequest,
    method: string,
    url: string | URL,
    asyncFlag: boolean = true,
    username?: string | null,
    password?: string | null,
  ) {
    if (isPuluDetailInfoUrl(url)) {
      detailRequests.add(this);
    }

    return originalOpen.call(this, method, url, asyncFlag, username, password);
  };

  XMLHttpRequest.prototype.send = function (
    this: XMLHttpRequest,
    ...args: Parameters<XMLHttpRequest['send']>
  ) {
    const xhr = this;

    if (detailRequests.has(xhr)) {
      Object.defineProperty(xhr, 'responseText', {
        configurable: true,
        get() {
          let text: string;

          try {
            text = responseTextGetter?.call(xhr) ?? '';
          } catch {
            return '';
          }

          if (xhr.readyState !== 4 || !text || !shouldPatchNow()) {
            return text;
          }

          return patchDetailText(text);
        },
      });

      Object.defineProperty(xhr, 'response', {
        configurable: true,
        get() {
          const value = responseGetter?.call(xhr);

          if (xhr.readyState !== 4 || !value || !shouldPatchNow()) {
            return value;
          }

          if (typeof value === 'string') {
            return patchDetailText(value);
          }

          if (typeof value === 'object') {
            try {
              const payload = JSON.parse(JSON.stringify(value)) as unknown;

              return forceJianpuInDetailPayload(payload) ? payload : value;
            } catch {
              return value;
            }
          }

          return value;
        },
      });
    }

    return originalSend.apply(xhr, args);
  };
}

export default defineContentScript({
  matches: ['https://pulu.kugou.com/*'],
  runAt: 'document_start',
  world: 'MAIN',
  main() {
    installDetailInfoPatch();
  },
});
