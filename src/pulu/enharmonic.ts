export type PuluNotationDirection = 'left' | 'right';

export type PuluEnharmonicPairId =
  | 'sharp1-flat2'
  | 'sharp2-flat3'
  | 'natural3-flat4'
  | 'sharp3-natural4'
  | 'sharp4-flat5'
  | 'sharp5-flat6'
  | 'sharp6-flat7'
  | 'natural7-flatHigh1'
  | 'sharp7-high1';

export type PuluJianpuAccidental = 'sharp' | 'flat' | 'natural';

export type PuluNotationPairId = PuluEnharmonicPairId;

export type PuluNotationDirections = Record<
  PuluEnharmonicPairId,
  PuluNotationDirection | null
>;

export interface PuluEnharmonicPitch {
  /** Popup 中展示的记法，例如 ♯2、♭3、高音1。 */
  label: string;
  degree: number;
  accidental: PuluJianpuAccidental;
  /** 相对其所在简谱八度组的八度偏移。 */
  octaveShift: number;
  /** 和弦符号中对应的音名写法，例如 D#、Eb。 */
  chordSpelling: string;
}

export interface PuluEnharmonicPair {
  id: PuluEnharmonicPairId;
  left: PuluEnharmonicPitch;
  right: PuluEnharmonicPitch;
}

export interface PuluNotationTransform {
  sourceDegree: number;
  sourceAccidental: PuluJianpuAccidental;
  targetDegree: number;
  targetAccidental: PuluJianpuAccidental;
  /** 目标显示八度相对源显示八度的偏移。 */
  octaveDelta: number;
  sourceChordSpelling: string;
  targetChordSpelling: string;
}

export const PULU_ENHARMONIC_PAIRS: readonly PuluEnharmonicPair[] = [
  {
    id: 'sharp1-flat2',
    left: {
      label: '♯1',
      degree: 1,
      accidental: 'sharp',
      octaveShift: 0,
      chordSpelling: 'C#',
    },
    right: {
      label: '♭2',
      degree: 2,
      accidental: 'flat',
      octaveShift: 0,
      chordSpelling: 'Db',
    },
  },
  {
    id: 'sharp2-flat3',
    left: {
      label: '♯2',
      degree: 2,
      accidental: 'sharp',
      octaveShift: 0,
      chordSpelling: 'D#',
    },
    right: {
      label: '♭3',
      degree: 3,
      accidental: 'flat',
      octaveShift: 0,
      chordSpelling: 'Eb',
    },
  },
  {
    id: 'natural3-flat4',
    left: {
      label: '3',
      degree: 3,
      accidental: 'natural',
      octaveShift: 0,
      chordSpelling: 'E',
    },
    right: {
      label: '♭4',
      degree: 4,
      accidental: 'flat',
      octaveShift: 0,
      chordSpelling: 'Fb',
    },
  },
  {
    id: 'sharp3-natural4',
    left: {
      label: '♯3',
      degree: 3,
      accidental: 'sharp',
      octaveShift: 0,
      chordSpelling: 'E#',
    },
    right: {
      label: '4',
      degree: 4,
      accidental: 'natural',
      octaveShift: 0,
      chordSpelling: 'F',
    },
  },
  {
    id: 'sharp4-flat5',
    left: {
      label: '♯4',
      degree: 4,
      accidental: 'sharp',
      octaveShift: 0,
      chordSpelling: 'F#',
    },
    right: {
      label: '♭5',
      degree: 5,
      accidental: 'flat',
      octaveShift: 0,
      chordSpelling: 'Gb',
    },
  },
  {
    id: 'sharp5-flat6',
    left: {
      label: '♯5',
      degree: 5,
      accidental: 'sharp',
      octaveShift: 0,
      chordSpelling: 'G#',
    },
    right: {
      label: '♭6',
      degree: 6,
      accidental: 'flat',
      octaveShift: 0,
      chordSpelling: 'Ab',
    },
  },
  {
    id: 'sharp6-flat7',
    left: {
      label: '♯6',
      degree: 6,
      accidental: 'sharp',
      octaveShift: 0,
      chordSpelling: 'A#',
    },
    right: {
      label: '♭7',
      degree: 7,
      accidental: 'flat',
      octaveShift: 0,
      chordSpelling: 'Bb',
    },
  },
  {
    id: 'natural7-flatHigh1',
    left: {
      label: '7',
      degree: 7,
      accidental: 'natural',
      octaveShift: 0,
      chordSpelling: 'B',
    },
    right: {
      label: '♭高音1',
      degree: 1,
      accidental: 'flat',
      octaveShift: 1,
      chordSpelling: 'Cb',
    },
  },
  {
    id: 'sharp7-high1',
    left: {
      label: '♯7',
      degree: 7,
      accidental: 'sharp',
      octaveShift: 0,
      chordSpelling: 'B#',
    },
    right: {
      label: '高音1',
      degree: 1,
      accidental: 'natural',
      octaveShift: 1,
      chordSpelling: 'C',
    },
  },
];

export function createDefaultPuluNotationDirections(): PuluNotationDirections {
  return Object.fromEntries(
    PULU_ENHARMONIC_PAIRS.map((pair) => [pair.id, null]),
  ) as PuluNotationDirections;
}

/** 将外部传入的方向配置清洗为已知相等音对，非法或缺失项视为未激活。 */
export function normalizePuluNotationDirections(
  value: unknown,
): PuluNotationDirections {
  const raw =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : null;

  return Object.fromEntries(
    PULU_ENHARMONIC_PAIRS.map((pair) => {
      const direction = raw?.[pair.id];

      return [
        pair.id,
        direction === 'left' || direction === 'right' ? direction : null,
      ];
    }),
  ) as PuluNotationDirections;
}

export function hasActivePuluNotationDirections(
  directions: PuluNotationDirections,
): boolean {
  return PULU_ENHARMONIC_PAIRS.some(
    (pair) => directions[pair.id] === 'left' || directions[pair.id] === 'right',
  );
}

export function getPuluNotationTransforms(
  directions: PuluNotationDirections,
): PuluNotationTransform[] {
  const transforms: PuluNotationTransform[] = [];

  for (const pair of PULU_ENHARMONIC_PAIRS) {
    const direction = directions[pair.id];

    if (!direction) {
      continue;
    }

    // ← 表示从右侧记法替换为左侧记法；→ 表示从左侧替换为右侧。
    const source = direction === 'left' ? pair.right : pair.left;
    const target = direction === 'left' ? pair.left : pair.right;

    transforms.push({
      sourceDegree: source.degree,
      sourceAccidental: source.accidental,
      targetDegree: target.degree,
      targetAccidental: target.accidental,
      octaveDelta: target.octaveShift - source.octaveShift,
      sourceChordSpelling: source.chordSpelling,
      targetChordSpelling: target.chordSpelling,
    });
  }

  return transforms;
}
