import {
  convertPuluChordSymbolText,
  forceJianpuInDetailPayload,
  isForceJianpuEnabled,
  isPuluDetailInfoUrl,
  isPuluSheetPath,
  PULU_DOWNLOAD_MUSICXML_REQUEST,
  PULU_DOWNLOAD_MUSICXML_RESULT,
  PULU_FLAT_TO_SHARP_PAGE_EVENT,
  type PuluDetailInfoPayload,
  type PuluFlatToSharpAction,
} from '@/utils/pulu-force';

type XhrGetter<T> = (this: XMLHttpRequest) => T;
type PrintContextWindow = Window & {
  __musicXmlPrintContext?: {
    notationMode?: string;
    xmlSource?: string;
  };
};

const ORIGINAL_TEXT_ATTRIBUTE = 'data-jiankey-original-text';
const ORIGINAL_CHORD_ATTRIBUTE = 'data-jiankey-original-chord-text';

let forceJianpuApplied = false;
let lastDetailPayload: PuluDetailInfoPayload | null = null;

function rememberDetailPayload(payload: unknown) {
  if (payload && typeof payload === 'object') {
    lastDetailPayload = payload as PuluDetailInfoPayload;
  }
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

function sanitizeFileName(value: string): string {
  const safe = [...value]
    .map((char) => {
      const code = char.charCodeAt(0);

      if (code < 32 || /[\\/:*?"<>|]/.test(char)) {
        return '_';
      }

      return char;
    })
    .join('');

  return safe.replace(/\s+/g, ' ').trim().slice(0, 120);
}

function getSheetIdFromPath(): string {
  const match = /\/sheet\/([^/?#]+)/.exec(location.pathname);

  return match?.[1] ?? '';
}

function buildMusicXmlFileName(): string {
  const info = lastDetailPayload?.data?.opern_info;
  const song =
    lastDetailPayload?.data?.song_name ||
    info?.opern_name ||
    getSheetIdFromPath() ||
    'pulu-score';
  const parts = [song, info?.opern_type_name || 'MusicXML'];

  if (info?.original_tune) {
    parts.push(`${info.original_tune}调`);
  }

  const level = Number(info?.opern_level);
  const levelMap: Record<number, string> = {
    0: '基础',
    1: '进阶',
    2: '中级',
  };

  if (Number.isFinite(level)) {
    parts.push(levelMap[level] ?? `难度${level}`);
  }

  return `${sanitizeFileName(parts.join(' - ')) || 'pulu-score'}.musicxml`;
}

async function fetchCurrentMusicXmlFromDetail(): Promise<string> {
  const info = lastDetailPayload?.data?.opern_info;
  const files = info?.opern_level_file;

  if (!files) {
    throw new Error('当前页面没有可用的 MusicXML 地址。');
  }

  const params = new URLSearchParams(location.search);
  const requested = params.get('sheetDataType');
  let url = requested ? files[requested] : undefined;

  if (!url && info?.opern_level != null) {
    url = files[String(info.opern_level)];
  }

  if (!url) {
    url = Object.values(files)[0];
  }

  if (!url) {
    throw new Error('当前页面没有可用的 MusicXML 地址。');
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`MusicXML 请求失败：HTTP ${response.status}`);
  }

  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (
    bytes.length >= 4 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === 'KQPU'
  ) {
    throw new Error('当前谱面为加密格式，请等待曲谱加载完成后重试。');
  }

  const text = new TextDecoder().decode(bytes);

  if (!/<score-(?:partwise|timewise)/.test(text)) {
    throw new Error('当前谱面不是有效的 MusicXML。');
  }

  return text;
}

async function resolveCurrentMusicXml(): Promise<string> {
  const source = (window as PrintContextWindow).__musicXmlPrintContext
    ?.xmlSource;

  if (
    typeof source === 'string' &&
    /<score-(?:partwise|timewise)/.test(source)
  ) {
    return source;
  }

  return fetchCurrentMusicXmlFromDetail();
}

function triggerMusicXmlDownload(xml: string, filename: string) {
  const blob = new Blob([xml], {
    type: 'application/vnd.recordare.musicxml+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function handleMusicXmlDownloadRequest(requestId: string) {
  const postResult = (result: {
    ok: boolean;
    filename?: string;
    error?: string;
  }) => {
    window.postMessage(
      {
        type: PULU_DOWNLOAD_MUSICXML_RESULT,
        requestId,
        ...result,
      },
      location.origin,
    );
  };

  try {
    const xml = await resolveCurrentMusicXml();
    const filename = buildMusicXmlFileName();

    triggerMusicXmlDownload(xml, filename);
    postResult({ ok: true, filename });
  } catch (error) {
    postResult({
      ok: false,
      error: error instanceof Error ? error.message : '下载 MusicXML 失败。',
    });
  }
}

function installMusicXmlDownloadListener() {
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin) {
      return;
    }

    const data = event.data as { type?: string; requestId?: string };

    if (data?.type !== PULU_DOWNLOAD_MUSICXML_REQUEST) {
      return;
    }

    void handleMusicXmlDownloadRequest(String(data.requestId ?? ''));
  });
}

export default defineContentScript({
  matches: ['https://pulu.kugou.com/*'],
  runAt: 'document_start',
  world: 'MAIN',
  main() {
    installDetailInfoPatch();
    installFlatToSharpActionListener();
    installMusicXmlDownloadListener();
  },
});
