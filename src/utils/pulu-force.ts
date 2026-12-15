/**
 * PULU 页面用来读取“强制钢琴简谱”开关的本地标记。
 * 该标记由隔离世界的内容脚本写入，MAIN world 脚本在 document_start 同步读取。
 */
export const PULU_FORCE_JIANPU_FLAG_KEY = 'jiankey:pulu-force-jianpu';
export const PULU_FLAT_TO_SHARP_PAGE_EVENT =
  'jiankey:pulu-flat-to-sharp-action';
export const PULU_DOWNLOAD_MUSICXML_REQUEST =
  'jiankey:pulu-download-musicxml-request';
export const PULU_DOWNLOAD_MUSICXML_RESULT =
  'jiankey:pulu-download-musicxml-result';

export type PuluFlatToSharpAction = 'convert' | 'restore';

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

export const PULU_PIANO_AI_SOLO_TYPE_NAME = 'AI独奏谱';

export function isPuluDetailInfoUrl(rawUrl: string | URL): boolean {
  try {
    const url = new URL(String(rawUrl), location.href);

    return url.pathname.endsWith('/opern/v1/detail/info');
  } catch {
    return false;
  }
}

export function isPuluSheetPath(pathname: string): boolean {
  return pathname.startsWith('/sheet/') || pathname.startsWith('/m/sheet/');
}

export function isForceJianpuEnabled(): boolean {
  try {
    return localStorage.getItem(PULU_FORCE_JIANPU_FLAG_KEY) !== '0';
  } catch {
    return true;
  }
}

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
export function convertPuluChordSymbolText(text: string): string {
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

/**
 * 把详情接口中的钢琴 AI独奏谱从五线谱修正为固定调简谱。
 * 只处理 open_type=3、instruments=3、opern_type_name=AI独奏谱 的谱面。
 * 返回是否发生了修改。
 */
export function forceJianpuInDetailPayload(payload: unknown): boolean {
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
