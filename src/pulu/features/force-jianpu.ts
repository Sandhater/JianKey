import {
  isPuluDetailInfoUrl,
  isPuluSheetPath,
  PULU_FORCE_JIANPU_FLAG_KEY,
  PULU_PIANO_AI_SOLO_TYPE_NAME,
} from '../site';

type XhrGetter<T> = (this: XMLHttpRequest) => T;

export type PuluDetailInfoPayload = {
  data?: {
    song_name?: string;
    singer_name?: string;
    opern_info?: {
      opern_id?: string;
      open_type?: number;
      instruments?: number;
      opern_name?: string;
      opern_type_name?: string;
      original_tune?: string;
      opern_level?: number;
      opern_level_file?: Record<string, string>;
      opern_draw_type_name?: string;
    };
  };
};

let forceJianpuApplied = false;
let lastDetailPayload: PuluDetailInfoPayload | null = null;

function isForceJianpuEnabled(): boolean {
  try {
    return localStorage.getItem(PULU_FORCE_JIANPU_FLAG_KEY) !== '0';
  } catch {
    return true;
  }
}

export function isForceJianpuApplied(): boolean {
  return forceJianpuApplied;
}

export function getLastPuluDetailPayload(): PuluDetailInfoPayload | null {
  return lastDetailPayload;
}

function rememberDetailPayload(payload: unknown) {
  if (payload && typeof payload === 'object') {
    lastDetailPayload = payload as PuluDetailInfoPayload;
  }
}

function forceJianpuInDetailPayload(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') {
    return false;
  }

  const info = (payload as PuluDetailInfoPayload).data?.opern_info;

  if (
    !info ||
    Number(info.open_type) !== 3 ||
    Number(info.instruments) !== 3 ||
    info.opern_type_name?.trim() !== PULU_PIANO_AI_SOLO_TYPE_NAME
  ) {
    return false;
  }

  info.instruments = 4;
  info.opern_draw_type_name = '钢琴简谱';

  return true;
}

function processDetailPayload(payload: unknown, allowPatch: boolean): boolean {
  rememberDetailPayload(payload);

  if (!allowPatch) {
    return false;
  }

  const changed = forceJianpuInDetailPayload(payload);

  if (changed) {
    forceJianpuApplied = true;
  }

  return changed;
}

function patchDetailText(text: string, allowPatch: boolean): string {
  try {
    const payload = JSON.parse(text) as unknown;

    return processDetailPayload(payload, allowPatch)
      ? JSON.stringify(payload)
      : text;
  } catch {
    return text;
  }
}

function shouldPatchDetailNow(): boolean {
  return isPuluSheetPath(location.pathname) && isForceJianpuEnabled();
}

/**
 * 详情接口里的 instruments 决定谱面类型。
 * 对钢琴 AI独奏谱，详情接口返回 3，网页端会错误地渲染成五线谱；
 * 在响应被业务代码读取前改成 4，让网页端按固定调简谱渲染。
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
      forceJianpuApplied = false;
      lastDetailPayload = null;

      Object.defineProperty(xhr, 'responseText', {
        configurable: true,
        get() {
          let text: string;

          try {
            text = responseTextGetter?.call(xhr) ?? '';
          } catch {
            return '';
          }

          if (xhr.readyState !== 4 || !text) {
            return text;
          }

          return patchDetailText(text, shouldPatchDetailNow());
        },
      });

      Object.defineProperty(xhr, 'response', {
        configurable: true,
        get() {
          const value = responseGetter?.call(xhr);

          if (xhr.readyState !== 4 || !value) {
            return value;
          }

          const allowPatch = shouldPatchDetailNow();

          if (typeof value === 'string') {
            return patchDetailText(value, allowPatch);
          }

          if (typeof value === 'object') {
            try {
              const payload = JSON.parse(JSON.stringify(value)) as unknown;

              return processDetailPayload(payload, allowPatch)
                ? payload
                : value;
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

export function installForceJianpuFeature() {
  installDetailInfoPatch();
}
