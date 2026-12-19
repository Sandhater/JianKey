import type { PuluNotationDirections } from './enharmonic';

export const SET_PULU_FORCE_JIANPU = 'jiankey:set-pulu-force-jianpu' as const;
export const APPLY_PULU_PITCH_NOTATION =
  'jiankey:apply-pulu-pitch-notation' as const;
export const DOWNLOAD_PULU_MUSICXML = 'jiankey:download-pulu-musicxml' as const;
export const GET_PULU_RENDER_STATE = 'jiankey:get-pulu-render-state' as const;
export const PULU_RENDER_STATE_REQUEST = 'jiankey:pulu-render-state-request';
export const PULU_RENDER_STATE_RESULT = 'jiankey:pulu-render-state-result';
export const PULU_CONTENT_SCRIPT_PROTOCOL_VERSION = 2;

export const PULU_PITCH_NOTATION_PAGE_EVENT =
  'jiankey:pulu-pitch-notation-action' as const;
export const PULU_DOWNLOAD_MUSICXML_REQUEST =
  'jiankey:pulu-download-musicxml-request' as const;
export const PULU_DOWNLOAD_MUSICXML_RESULT =
  'jiankey:pulu-download-musicxml-result' as const;

export type PuluPitchNotationAction = 'convert' | 'restore';

export interface SetPuluForceJianpuMessage {
  type: typeof SET_PULU_FORCE_JIANPU;
  enabled: boolean;
  /** 写入标记后是否自动刷新页面，默认 true。 */
  reload?: boolean;
}

export interface ApplyPuluPitchNotationMessage {
  type: typeof APPLY_PULU_PITCH_NOTATION;
  action: PuluPitchNotationAction;
  directions: PuluNotationDirections;
}

export interface DownloadPuluMusicXmlMessage {
  type: typeof DOWNLOAD_PULU_MUSICXML;
}

export interface DownloadPuluMusicXmlResponse {
  ok: boolean;
  filename?: string;
  error?: string;
}

export interface PuluRenderStateResponse {
  jianpuRendered: boolean;
  protocolVersion?: number;
}

export interface PuluRenderStateRequestMessage {
  type: typeof PULU_RENDER_STATE_REQUEST;
  requestId: string;
}

export interface PuluRenderStateResultMessage {
  type: typeof PULU_RENDER_STATE_RESULT;
  requestId: string;
  notationMode?: string;
  jianpuRendered: boolean;
}

export interface SetPuluSettingResponse {
  ok: boolean;
}

export interface PuluPitchNotationPageMessage {
  type: typeof PULU_PITCH_NOTATION_PAGE_EVENT;
  action: PuluPitchNotationAction;
  directions: PuluNotationDirections;
}

export interface PuluDownloadMusicXmlRequestMessage {
  type: typeof PULU_DOWNLOAD_MUSICXML_REQUEST;
  requestId: string;
}

export interface PuluDownloadMusicXmlResultMessage {
  type: typeof PULU_DOWNLOAD_MUSICXML_RESULT;
  requestId: string;
  ok: boolean;
  filename?: string;
  error?: string;
}
