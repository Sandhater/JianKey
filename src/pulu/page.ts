import { installDownloadFeature } from './features/download';
import { installForceJianpuFeature } from './features/force-jianpu';
import { installPitchNotationFeature } from './features/pitch-notation';
import {
  PULU_RENDER_STATE_REQUEST,
  PULU_RENDER_STATE_RESULT,
  type PuluRenderStateRequestMessage,
} from './messages';
import { isPuluJianpuRenderedByDom } from './site';

type PrintContextWindow = Window & {
  __musicXmlPrintContext?: { notationMode?: string };
};

function installRenderStateListener() {
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin) {
      return;
    }

    const data = event.data as Partial<PuluRenderStateRequestMessage>;

    if (data.type !== PULU_RENDER_STATE_REQUEST || !data.requestId) {
      return;
    }

    const notationMode = (window as PrintContextWindow).__musicXmlPrintContext
      ?.notationMode;

    window.postMessage(
      {
        type: PULU_RENDER_STATE_RESULT,
        requestId: data.requestId,
        notationMode,
        jianpuRendered:
          typeof notationMode === 'string'
            ? notationMode.startsWith('jianpu')
            : isPuluJianpuRenderedByDom(document),
      },
      location.origin,
    );
  });
}

export function installPuluPage() {
  installRenderStateListener();
  installForceJianpuFeature();
  installPitchNotationFeature();
  installDownloadFeature();
}
