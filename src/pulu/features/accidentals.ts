import {
  PULU_FLAT_TO_SHARP_PAGE_EVENT,
  type PuluFlatToSharpAction,
  type PuluFlatToSharpPageMessage,
} from '../messages';
import { isPuluSheetPath } from '../site';

type PrintContextWindow = Window & {
  __musicXmlPrintContext?: { notationMode?: string };
};

const ORIGINAL_TEXT_ATTRIBUTE = 'data-jiankey-original-text';
const ORIGINAL_CHORD_ATTRIBUTE = 'data-jiankey-original-chord-text';

const FLAT_TO_SHARP_ROOT: Record<string, string> = {
  Cb: 'B',
  Db: 'C#',
  Eb: 'D#',
  Fb: 'E',
  Gb: 'F#',
  Ab: 'G#',
  Bb: 'A#',
};

/**
 * 把和弦根音中的降号改成等音升号，保留和弦后缀与转位低音。
 * 例：Ab -> G#、Bbsus4 -> A#sus4、Cm/Gb -> Cm/F#。
 */
function convertChordSymbolText(text: string): string {
  const convertPart = (part: string): string => {
    const match = /^([A-G])(b|#)?(.*)$/.exec(part);

    if (!match) {
      return part;
    }

    const root = `${match[1]}${match[2] ?? ''}`;
    const suffix = match[3] ?? '';

    return `${FLAT_TO_SHARP_ROOT[root] ?? root}${suffix}`;
  };

  const parts = text.split('/');
  const convertedMain = convertPart(parts[0] ?? '');
  const bass = parts.slice(1).join('/');

  return bass ? `${convertedMain}/${convertPart(bass)}` : convertedMain;
}

function shouldConvertRenderedNow(): boolean {
  if (!isPuluSheetPath(location.pathname)) {
    return false;
  }

  const mode = (window as PrintContextWindow).__musicXmlPrintContext
    ?.notationMode;

  if (typeof mode === 'string') {
    return mode.startsWith('jianpu');
  }

  // 某些页面版本未暴露 notationMode，此时以当前 SVG 的实际字体判断。
  // 不再依赖强制简谱功能是否曾经改写过详情响应。
  return (
    document.querySelector('#score_root text[font-family="OSMDJianpu"]') !==
    null
  );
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
    const next = convertChordSymbolText(current);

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

function isFlatToSharpPageMessage(
  data: unknown,
): data is PuluFlatToSharpPageMessage {
  return (
    !!data &&
    typeof data === 'object' &&
    (data as { type?: string }).type === PULU_FLAT_TO_SHARP_PAGE_EVENT
  );
}

function installAccidentalsMessageListener() {
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin) {
      return;
    }

    if (!isFlatToSharpPageMessage(event.data)) {
      return;
    }

    const action: PuluFlatToSharpAction = event.data.action;

    if (action === 'restore') {
      restoreRenderedNotation();
      return;
    }

    if (action === 'convert') {
      convertRenderedNotation();
    }
  });
}

export function installAccidentalsFeature() {
  installAccidentalsMessageListener();
}
