import {
  PULU_DOWNLOAD_MUSICXML_REQUEST,
  PULU_DOWNLOAD_MUSICXML_RESULT,
  type PuluDownloadMusicXmlRequestMessage,
  type PuluDownloadMusicXmlResultMessage,
} from '../messages';
import { getLastPuluDetailPayload } from './force-jianpu';

type PrintContextWindow = Window & {
  __musicXmlPrintContext?: { xmlSource?: string };
};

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
  const payload = getLastPuluDetailPayload();
  const info = payload?.data?.opern_info;
  const song =
    payload?.data?.song_name ||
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
  const info = getLastPuluDetailPayload()?.data?.opern_info;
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
  const postResult = (
    result: Omit<PuluDownloadMusicXmlResultMessage, 'type' | 'requestId'>,
  ) => {
    window.postMessage(
      {
        type: PULU_DOWNLOAD_MUSICXML_RESULT,
        requestId,
        ...result,
      } satisfies PuluDownloadMusicXmlResultMessage,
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

function isDownloadRequestMessage(
  data: unknown,
): data is PuluDownloadMusicXmlRequestMessage {
  return (
    !!data &&
    typeof data === 'object' &&
    (data as { type?: string }).type === PULU_DOWNLOAD_MUSICXML_REQUEST
  );
}

function installMusicXmlDownloadListener() {
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin) {
      return;
    }

    if (!isDownloadRequestMessage(event.data)) {
      return;
    }

    void handleMusicXmlDownloadRequest(event.data.requestId ?? '');
  });
}

export function installDownloadFeature() {
  installMusicXmlDownloadListener();
}
