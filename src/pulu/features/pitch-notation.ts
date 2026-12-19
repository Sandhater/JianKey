import {
  getPuluNotationTransforms,
  normalizePuluNotationDirections,
  type PuluJianpuAccidental,
  type PuluNotationDirections,
  type PuluNotationTransform,
} from '../enharmonic';
import {
  PULU_PITCH_NOTATION_PAGE_EVENT,
  type PuluPitchNotationAction,
  type PuluPitchNotationPageMessage,
} from '../messages';
import { isPuluJianpuRenderedByDom, isPuluSheetPath } from '../site';

type PrintContextWindow = Window & {
  __musicXmlPrintContext?: { notationMode?: string };
};

interface TextPoint {
  element: Element;
  x: number;
  y: number;
}

interface JianpuNote {
  number: Element;
  degree: number;
  x: number;
  y: number;
  accidental: {
    element: Element;
    kind: PuluJianpuAccidental;
  } | null;
  upperDots: TextPoint[];
  lowerDots: TextPoint[];
  octave: number;
}

const ORIGINAL_TEXT_ATTRIBUTE = 'data-jiankey-original-text';
const ORIGINAL_CHORD_ATTRIBUTE = 'data-jiankey-original-chord-text';
const ADDED_DOT_ATTRIBUTE = 'data-jiankey-added-dot';
const ADDED_ACCIDENTAL_ATTRIBUTE = 'data-jiankey-added-accidental';
const HIDDEN_DOT_ATTRIBUTE = 'data-jiankey-hidden-dot';
const HIDDEN_ACCIDENTAL_ATTRIBUTE = 'data-jiankey-hidden-accidental';

const ACCIDENTAL_GLYPHS: Record<PuluJianpuAccidental, string> = {
  sharp: '♯',
  flat: '♭',
  natural: '♮',
};

const DOT_X_OFFSET = 2.5;
const UPPER_DOT_OFFSETS = [-13, -18, -23];
const LOWER_DOT_OFFSETS = [13, 18, 23];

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
  return isPuluJianpuRenderedByDom(document);
}

function getTextPoint(element: Element): TextPoint | null {
  const x = Number(element.getAttribute('x'));
  const y = Number(element.getAttribute('y'));

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }

  return { element, x, y };
}

function parseAccidentalKind(text: string): PuluJianpuAccidental | null {
  if (text === '♯') {
    return 'sharp';
  }

  if (text === '♭') {
    return 'flat';
  }

  if (text === '♮') {
    return 'natural';
  }

  return null;
}

function isInsideChordSymbol(element: Element): boolean {
  return element.closest('g.chord-symbol') !== null;
}

function getJianpuTextElements(root: Element): Element[] {
  return Array.from(
    root.querySelectorAll('text[font-family="OSMDJianpu"]'),
  ).filter((element) => !isInsideChordSymbol(element));
}

function collectJianpuNotes(root: Element): JianpuNote[] {
  const numberPoints: Array<TextPoint & { degree: number }> = [];
  const accidentalPoints: Array<TextPoint & { kind: PuluJianpuAccidental }> =
    [];
  const dotPoints: TextPoint[] = [];

  for (const element of getJianpuTextElements(root)) {
    const point = getTextPoint(element);

    if (!point) {
      continue;
    }

    const text = element.textContent?.trim() ?? '';

    if (/^[1-7]$/.test(text)) {
      numberPoints.push({ ...point, degree: Number(text) });
      continue;
    }

    const accidentalKind = parseAccidentalKind(text);

    if (accidentalKind) {
      accidentalPoints.push({ ...point, kind: accidentalKind });
      continue;
    }

    if (text === '•') {
      dotPoints.push(point);
    }
  }

  const accidentalByNumber = new Map<
    Element,
    { element: Element; kind: PuluJianpuAccidental }
  >();

  for (const accidental of accidentalPoints) {
    let target: (TextPoint & { degree: number }) | null = null;
    let bestDx = Number.POSITIVE_INFINITY;

    for (const number of numberPoints) {
      const dx = number.x - accidental.x;
      const dy = Math.abs(number.y - accidental.y);

      if (dx < -2 || dx > 24 || dy > 26 || dx >= bestDx) {
        continue;
      }

      bestDx = dx;
      target = number;
    }

    if (target && !accidentalByNumber.has(target.element)) {
      accidentalByNumber.set(target.element, {
        element: accidental.element,
        kind: accidental.kind,
      });
    }
  }

  return numberPoints.map((number) => {
    const nearbyDots = dotPoints.filter((dot) => {
      const dx = dot.x - number.x;
      const dy = dot.y - number.y;

      return dx >= -2 && dx <= 8 && Math.abs(dy) >= 6 && Math.abs(dy) <= 30;
    });
    const upperDots = nearbyDots
      .filter((dot) => dot.y < number.y)
      .sort((a, b) => Math.abs(a.y - number.y) - Math.abs(b.y - number.y));
    const lowerDots = nearbyDots
      .filter((dot) => dot.y > number.y)
      .sort((a, b) => Math.abs(a.y - number.y) - Math.abs(b.y - number.y));

    return {
      number: number.element,
      degree: number.degree,
      x: number.x,
      y: number.y,
      accidental: accidentalByNumber.get(number.element) ?? null,
      upperDots,
      lowerDots,
      octave: upperDots.length - lowerDots.length,
    };
  });
}

function markOriginalText(element: Element) {
  if (!element.hasAttribute(ORIGINAL_TEXT_ATTRIBUTE)) {
    element.setAttribute(ORIGINAL_TEXT_ATTRIBUTE, element.textContent ?? '');
  }
}

function setElementText(element: Element, text: string) {
  markOriginalText(element);
  element.textContent = text;
}

function getDecorationGroup(element: Element): Element {
  return element.closest('g.vf-text') ?? element.parentElement ?? element;
}

function setGroupDisplayHidden(group: Element, hidden: boolean) {
  if (group instanceof SVGElement || group instanceof HTMLElement) {
    if (hidden) {
      group.style.display = 'none';
    } else {
      group.style.removeProperty('display');
    }
  }
}

function hideOriginalGroup(group: Element, marker: string) {
  if (group.hasAttribute(marker)) {
    return;
  }

  group.setAttribute(marker, '1');
  setGroupDisplayHidden(group, true);
}

function cloneTextGroup(
  templateText: Element,
  marker: string,
): { group: Element; text: Element } {
  const templateGroup = getDecorationGroup(templateText);
  const group = templateGroup.cloneNode(true) as Element;

  group.removeAttribute('id');
  group.setAttribute(marker, '1');

  let text: Element | null = group.querySelector('text');

  if (!text) {
    text = templateText.cloneNode(true) as Element;
    group.append(text);
  }

  return { group, text };
}

function createAccidentalGroup(
  note: JianpuNote,
  glyph: string,
  templateText: Element | null,
): Element {
  const source = templateText ?? note.number;
  const { group, text } = cloneTextGroup(source, ADDED_ACCIDENTAL_ATTRIBUTE);

  text.textContent = glyph;
  text.setAttribute('x', String(note.x - 4.3));
  text.setAttribute('y', String(note.y - 12.4));

  if (!templateText) {
    text.setAttribute('font-size', '17px');
    text.setAttribute('font-weight', 'normal');
  }

  return group;
}

function createDotGroup(
  note: JianpuNote,
  templateText: Element | null,
  x: number,
  y: number,
): Element {
  const source = templateText ?? note.number;
  const { group, text } = cloneTextGroup(source, ADDED_DOT_ATTRIBUTE);

  text.textContent = '•';
  text.setAttribute('x', String(x));
  text.setAttribute('y', String(y));

  if (!templateText) {
    text.setAttribute('font-size', '20px');
    text.setAttribute('font-weight', 'normal');
    text.setAttribute('font-style', 'normal');
  }

  return group;
}

function insertBeforeNumberGroup(note: JianpuNote, element: Element) {
  const numberGroup = getDecorationGroup(note.number);
  const parent = numberGroup.parentElement;

  if (parent) {
    parent.insertBefore(element, numberGroup);
  }
}

function insertAfterNumberGroup(note: JianpuNote, element: Element) {
  const numberGroup = getDecorationGroup(note.number);
  const parent = numberGroup.parentElement;

  if (parent) {
    parent.insertBefore(element, numberGroup.nextSibling);
  }
}

function applyAccidental(
  note: JianpuNote,
  targetKind: PuluJianpuAccidental,
  templateAccidental: Element | null,
) {
  if (targetKind === 'natural') {
    if (note.accidental && note.accidental.kind !== 'natural') {
      hideOriginalGroup(
        getDecorationGroup(note.accidental.element),
        HIDDEN_ACCIDENTAL_ATTRIBUTE,
      );
    }

    return;
  }

  const glyph = ACCIDENTAL_GLYPHS[targetKind];

  if (note.accidental) {
    if (note.accidental.kind !== targetKind) {
      setElementText(note.accidental.element, glyph);
    }

    return;
  }

  const accidentalGroup = createAccidentalGroup(
    note,
    glyph,
    templateAccidental,
  );

  insertBeforeNumberGroup(note, accidentalGroup);
}

function applyOctave(
  note: JianpuNote,
  targetOctave: number,
  templateDot: Element | null,
) {
  const desiredUpper = Math.max(0, targetOctave);
  const desiredLower = Math.max(0, -targetOctave);

  note.upperDots.forEach((dot, index) => {
    if (index >= desiredUpper) {
      hideOriginalGroup(getDecorationGroup(dot.element), HIDDEN_DOT_ATTRIBUTE);
    }
  });

  note.lowerDots.forEach((dot, index) => {
    if (index >= desiredLower) {
      hideOriginalGroup(getDecorationGroup(dot.element), HIDDEN_DOT_ATTRIBUTE);
    }
  });

  for (let index = note.upperDots.length; index < desiredUpper; index += 1) {
    const offset = UPPER_DOT_OFFSETS[index] ?? -13 - 5 * index;
    const dotGroup = createDotGroup(
      note,
      templateDot,
      note.x + DOT_X_OFFSET,
      note.y + offset,
    );

    insertAfterNumberGroup(note, dotGroup);
  }

  for (let index = note.lowerDots.length; index < desiredLower; index += 1) {
    const offset = LOWER_DOT_OFFSETS[index] ?? 13 + 5 * index;
    const dotGroup = createDotGroup(
      note,
      templateDot,
      note.x + DOT_X_OFFSET,
      note.y + offset,
    );

    insertAfterNumberGroup(note, dotGroup);
  }
}

function convertJianpuNotes(
  root: Element,
  transforms: readonly PuluNotationTransform[],
) {
  const notes = collectJianpuNotes(root);

  if (notes.length === 0 || transforms.length === 0) {
    return;
  }

  const jianpuTexts = getJianpuTextElements(root);
  const templateAccidental =
    jianpuTexts.find((element) =>
      parseAccidentalKind(element.textContent ?? ''),
    ) ?? null;
  const templateDot =
    jianpuTexts.find((element) => element.textContent?.trim() === '•') ?? null;

  for (const note of notes) {
    const sourceAccidental: PuluJianpuAccidental =
      note.accidental?.kind ?? 'natural';
    const transform = transforms.find(
      (item) =>
        item.sourceDegree === note.degree &&
        item.sourceAccidental === sourceAccidental,
    );

    if (!transform) {
      continue;
    }

    setElementText(note.number, String(transform.targetDegree));
    applyAccidental(note, transform.targetAccidental, templateAccidental);
    applyOctave(note, note.octave + transform.octaveDelta, templateDot);
  }
}

/**
 * 把和弦根音/转位低音按相同的相等音方向替换。
 * 例：Ab -> G#、Bbsus4 -> A#sus4、Cm/Gb -> Cm/F#。
 */
function convertChordSymbolText(
  text: string,
  transforms: readonly PuluNotationTransform[],
): string {
  const convertPart = (part: string): string => {
    const match = /^([A-G])([#b]?)(.*)$/.exec(part);

    if (!match) {
      return part;
    }

    const spelling = `${match[1]}${match[2] ?? ''}`;
    const suffix = match[3] ?? '';
    const transform = transforms.find(
      (item) => item.sourceChordSpelling === spelling,
    );

    return `${transform?.targetChordSpelling ?? spelling}${suffix}`;
  };

  const parts = text.split('/');
  const convertedMain = convertPart(parts[0] ?? '');
  const bass = parts.slice(1).join('/');

  return bass ? `${convertedMain}/${convertPart(bass)}` : convertedMain;
}

function convertChordSymbols(
  root: Element,
  transforms: readonly PuluNotationTransform[],
) {
  if (transforms.length === 0) {
    return;
  }

  for (const group of Array.from(
    root.querySelectorAll<SVGGElement>('g.chord-symbol'),
  )) {
    const textElement = group.querySelector('text');

    if (!textElement) {
      continue;
    }

    const current =
      group.getAttribute('data-chord-symbol-text') ??
      textElement.textContent ??
      '';
    const next = convertChordSymbolText(current, transforms);

    if (next === current) {
      continue;
    }

    markOriginalText(textElement);

    if (!group.hasAttribute(ORIGINAL_CHORD_ATTRIBUTE)) {
      group.setAttribute(ORIGINAL_CHORD_ATTRIBUTE, current);
    }

    textElement.textContent = next;
    group.setAttribute('data-chord-symbol-text', next);
  }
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

  for (const marker of [ADDED_DOT_ATTRIBUTE, ADDED_ACCIDENTAL_ATTRIBUTE]) {
    for (const element of Array.from(root.querySelectorAll(`[${marker}]`))) {
      element.remove();
    }
  }

  for (const marker of [HIDDEN_DOT_ATTRIBUTE, HIDDEN_ACCIDENTAL_ATTRIBUTE]) {
    for (const element of Array.from(root.querySelectorAll(`[${marker}]`))) {
      element.removeAttribute(marker);
      setGroupDisplayHidden(element, false);
    }
  }
}

function convertRenderedNotation(directions: PuluNotationDirections) {
  if (!shouldConvertRenderedNow()) {
    return;
  }

  const root = document.getElementById('score_root');

  if (!root) {
    return;
  }

  // 每次替换都从原始谱面重新应用配置，避免重复点击导致叠加。
  restoreRenderedNotation();

  const transforms = getPuluNotationTransforms(directions);

  if (transforms.length === 0) {
    return;
  }

  convertJianpuNotes(root, transforms);
  convertChordSymbols(root, transforms);
}

function isPitchNotationPageMessage(
  data: unknown,
): data is PuluPitchNotationPageMessage {
  return (
    !!data &&
    typeof data === 'object' &&
    (data as { type?: string }).type === PULU_PITCH_NOTATION_PAGE_EVENT
  );
}

function installPitchNotationMessageListener() {
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin) {
      return;
    }

    if (!isPitchNotationPageMessage(event.data)) {
      return;
    }

    const action: PuluPitchNotationAction = event.data.action;

    if (action === 'restore') {
      restoreRenderedNotation();
      return;
    }

    if (action === 'convert') {
      convertRenderedNotation(
        normalizePuluNotationDirections(event.data.directions),
      );
    }
  });
}

export function installPitchNotationFeature() {
  installPitchNotationMessageListener();
}
