import {
  convertPuluChordSymbolText,
  forceJianpuInDetailPayload,
  isForceJianpuEnabled,
  isPuluDetailInfoUrl,
  isPuluSheetPath,
  PULU_FLAT_TO_SHARP_PAGE_EVENT,
  type PuluFlatToSharpAction,
} from '@/utils/pulu-force';

type XhrGetter<T> = (this: XMLHttpRequest) => T;
type PrintContextWindow = Window & {
  __musicXmlPrintContext?: { notationMode?: string };
};

const ORIGINAL_TEXT_ATTRIBUTE = 'data-jiankey-original-text';
const ORIGINAL_CHORD_ATTRIBUTE = 'data-jiankey-original-chord-text';

let forceJianpuApplied = false;

function patchDetailPayload(payload: unknown): boolean {
  const changed = forceJianpuInDetailPayload(payload);

  if (changed) {
    forceJianpuApplied = true;
  }

  return changed;
}

function patchDetailText(text: string): string {
  try {
    const payload = JSON.parse(text) as unknown;

    return patchDetailPayload(payload) ? JSON.stringify(payload) : text;
  } catch {
    return text;
  }
}

function shouldPatchDetailNow(): boolean {
  return isPuluSheetPath(location.pathname) && isForceJianpuEnabled();
}

function shouldConvertRenderedNow(): boolean {
  if (!forceJianpuApplied || !isPuluSheetPath(location.pathname)) {
    return false;
  }

  const mode = (window as PrintContextWindow).__musicXmlPrintContext
    ?.notationMode;

  return typeof mode !== 'string' || mode.startsWith('jianpu');
}

function rememberOriginalText(element: Element) {
  if (!element.hasAttribute(ORIGINAL_TEXT_ATTRIBUTE)) {
    element.setAttribute(ORIGINAL_TEXT_ATTRIBUTE, element.textContent ?? '');
  }
}

/**
 * 按简谱渲染后的几何位置把 ♭n 改成 ♯(n-1)。
 * 手动执行，可重复点击；原始文本保存在元素属性中供“恢复”使用。
 * 只处理 2-7 的单降号。
 */
function convertJianpuNoteFlats() {
  if (!shouldConvertRenderedNow()) {
    return;
  }

  const root = document.getElementById('score_root');

  if (!root) {
    return;
  }

  const texts = Array.from(root.querySelectorAll('text')).filter(
    (element) => element.getAttribute('font-family') === 'OSMDJianpu',
  );
  const numbers = texts.filter((element) =>
    /^[1-7]$/.test(element.textContent?.trim() ?? ''),
  );
  const flats = texts.filter((element) => element.textContent === '♭');

  for (const flat of flats) {
    const flatX = Number(flat.getAttribute('x'));
    const flatY = Number(flat.getAttribute('y'));

    if (!Number.isFinite(flatX) || !Number.isFinite(flatY)) {
      continue;
    }

    let target: Element | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const number of numbers) {
      const numberX = Number(number.getAttribute('x'));
      const numberY = Number(number.getAttribute('y'));
      const dx = numberX - flatX;
      const dy = Math.abs(numberY - flatY);

      if (dx < 0 || dx > 20 || dy > 30 || dx >= bestDistance) {
        continue;
      }

      bestDistance = dx;
      target = number;
    }

    if (!target) {
      continue;
    }

    const value = Number(target.textContent?.trim());

    if (!Number.isInteger(value) || value < 2 || value > 7) {
      continue;
    }

    rememberOriginalText(flat);
    rememberOriginalText(target);
    target.textContent = String(value - 1);
    flat.textContent = '♯';
  }
}

/**
 * 和弦符号由 OSMD 按当前调性拼写，手动替换根音降号。
 */
function convertChordSymbols() {
  if (!shouldConvertRenderedNow()) {
    return;
  }

  for (const group of document.querySelectorAll<SVGGElement>(
    '#score_root g.chord-symbol',
  )) {
    const textElement = group.querySelector('text');

    if (!textElement) {
      continue;
    }

    const current = textElement.textContent ?? '';
    const next = convertPuluChordSymbolText(current);

    if (next !== current) {
      rememberOriginalText(textElement);

      if (!group.hasAttribute(ORIGINAL_CHORD_ATTRIBUTE)) {
        group.setAttribute(
          ORIGINAL_CHORD_ATTRIBUTE,
          group.getAttribute('data-chord-symbol-text') ?? current,
        );
      }

      textElement.textContent = next;
      group.setAttribute('data-chord-symbol-text', next);
    }
  }
}

function convertRenderedNotation() {
  convertJianpuNoteFlats();
  convertChordSymbols();
}

function restoreRenderedNotation() {
  const root = document.getElementById('score_root');

  if (!root) {
    return;
  }

  for (const element of Array.from(
    root.querySelectorAll(`[${ORIGINAL_TEXT_ATTRIBUTE}]`),
  )) {
    const original = element.getAttribute(ORIGINAL_TEXT_ATTRIBUTE);

    if (original !== null) {
      element.textContent = original;
    }

    element.removeAttribute(ORIGINAL_TEXT_ATTRIBUTE);
  }

  for (const group of Array.from(
    root.querySelectorAll<SVGGElement>(
      `g.chord-symbol[${ORIGINAL_CHORD_ATTRIBUTE}]`,
    ),
  )) {
    const original = group.getAttribute(ORIGINAL_CHORD_ATTRIBUTE);

    if (original !== null) {
      group.setAttribute('data-chord-symbol-text', original);
    }

    group.removeAttribute(ORIGINAL_CHORD_ATTRIBUTE);
  }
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

      Object.defineProperty(xhr, 'responseText', {
        configurable: true,
        get() {
          let text: string;

          try {
            text = responseTextGetter?.call(xhr) ?? '';
          } catch {
            return '';
          }

          if (xhr.readyState !== 4 || !text || !shouldPatchDetailNow()) {
            return text;
          }

          return patchDetailText(text);
        },
      });

      Object.defineProperty(xhr, 'response', {
        configurable: true,
        get() {
          const value = responseGetter?.call(xhr);

          if (xhr.readyState !== 4 || !value || !shouldPatchDetailNow()) {
            return value;
          }

          if (typeof value === 'string') {
            return patchDetailText(value);
          }

          if (typeof value === 'object') {
            try {
              const payload = JSON.parse(JSON.stringify(value)) as unknown;

              return patchDetailPayload(payload) ? payload : value;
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

function installFlatToSharpActionListener() {
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin) {
      return;
    }

    const data = event.data as {
      type?: string;
      action?: PuluFlatToSharpAction;
    };

    if (data?.type !== PULU_FLAT_TO_SHARP_PAGE_EVENT) {
      return;
    }

    if (data.action === 'restore') {
      restoreRenderedNotation();
      return;
    }

    if (data.action === 'convert') {
      convertRenderedNotation();
    }
  });
}

export default defineContentScript({
  matches: ['https://pulu.kugou.com/*'],
  runAt: 'document_start',
  world: 'MAIN',
  main() {
    installDetailInfoPatch();
    installFlatToSharpActionListener();
  },
});
