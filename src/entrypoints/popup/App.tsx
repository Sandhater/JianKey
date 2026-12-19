import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

import {
  APPLY_PULU_FLAT_TO_SHARP,
  type ApplyPuluFlatToSharpMessage,
  DOWNLOAD_PULU_MUSICXML,
  type DownloadPuluMusicXmlMessage,
  type DownloadPuluMusicXmlResponse,
  GET_PULU_RENDER_STATE,
  type PuluRenderStateResponse,
  SET_PULU_FORCE_JIANPU,
  type SetPuluForceJianpuMessage,
  type SetPuluSettingResponse,
} from '@/pulu/messages';
import { PULU_FEATURE_FORCE_JIANPU_ID, PULU_SITE } from '@/pulu/site';
import {
  GET_PAGE_INFO,
  type GetPageInfoMessage,
  type PageInfo,
} from '@/utils/messages';
import {
  getSettings,
  isFeatureEnabled,
  isSiteEnabled,
  setFeatureEnabled,
} from '@/utils/settings';
import {
  getSupportedSite,
  type SiteFeature,
  type SupportedSite,
} from '@/utils/sites';

import './App.css';

type Detection =
  | { status: 'checking' }
  | { status: 'ready'; page: PageInfo; site: SupportedSite }
  | { status: 'unsupported'; page: PageInfo | null }
  | { status: 'error' };

interface StatusView {
  tone: 'checking' | 'supported' | 'unsupported' | 'error';
  text: string;
}

type SwitchFeature = Extract<SiteFeature, { control: 'switch' }>;
type ActionFeature = Extract<SiteFeature, { control: 'action' }>;

interface SwitchRowProps {
  feature: SwitchFeature;
  enabled: boolean;
  busy: boolean;
  error: string;
  onToggle: (enabled: boolean) => void;
}

interface TransposeRowProps {
  feature: ActionFeature;
  jianpuRendered: boolean;
  busy: boolean;
  notice: string;
  error: string;
  onAction: (action: 'convert' | 'restore') => void;
}

interface ControlSheetProps {
  features: readonly SiteFeature[];
  forceJianpu: boolean;
  jianpuRendered: boolean;
  forceBusy: boolean;
  forceError: string;
  convertBusy: boolean;
  convertNotice: string;
  convertError: string;
  downloadBusy: boolean;
  downloadNotice: string;
  downloadError: string;
  onToggleForceJianpu: (enabled: boolean) => void;
  onFlatToSharpAction: (action: 'convert' | 'restore') => void;
  onDownloadMusicXml: () => void;
}

function toStatusView(detection: Detection): StatusView {
  switch (detection.status) {
    case 'checking':
      return { tone: 'checking', text: '正在读取当前页面…' };
    case 'ready':
      return { tone: 'supported', text: `${detection.site.name} · 已就绪` };
    case 'unsupported':
      return { tone: 'unsupported', text: '当前页面暂不支持' };
    case 'error':
      return { tone: 'error', text: '无法读取当前页面' };
  }
}

function SwitchRow({
  feature,
  enabled,
  busy,
  error,
  onToggle,
}: SwitchRowProps) {
  return (
    <div className="sheet-section">
      <div className="primary-row">
        <span className="key-chip" aria-hidden="true">
          {feature.symbol}
        </span>
        <div className="row-copy">
          <h2>{feature.name}</h2>
          <p>{feature.description}</p>
        </div>
        <button
          type="button"
          className={`switch${enabled ? ' is-on' : ''}`}
          role="switch"
          aria-checked={enabled}
          aria-label={`${feature.name}，当前${enabled ? '已开启' : '已关闭'}`}
          disabled={busy}
          onClick={() => onToggle(!enabled)}
        >
          <span className="switch-thumb" aria-hidden="true" />
        </button>
      </div>
      {error ? (
        <p className="feedback feedback--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function TransposeRow({
  feature,
  jianpuRendered,
  busy,
  notice,
  error,
  onAction,
}: TransposeRowProps) {
  return (
    <div className="sheet-section">
      <div className="section-head">
        <span className="section-rule" aria-hidden="true" />
        <span className="section-title">{feature.name}</span>
        <span className="section-symbol" aria-hidden="true">
          {feature.symbol}
        </span>
      </div>
      <div className="button-row">
        <button
          type="button"
          className="button button--primary"
          disabled={!jianpuRendered || busy}
          onClick={() => onAction('convert')}
        >
          {busy ? '处理中…' : feature.actionLabel}
        </button>
        {feature.secondaryActionLabel ? (
          <button
            type="button"
            className="button button--ghost"
            disabled={!jianpuRendered || busy}
            onClick={() => onAction('restore')}
          >
            {feature.secondaryActionLabel}
          </button>
        ) : null}
      </div>
      {!jianpuRendered ? (
        <p className="helper">当前页面显示简谱时可转换</p>
      ) : null}
      {notice ? (
        <p className="feedback feedback--notice" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="feedback feedback--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ControlSheet({
  features,
  forceJianpu,
  jianpuRendered,
  forceBusy,
  forceError,
  convertBusy,
  convertNotice,
  convertError,
  downloadBusy,
  downloadNotice,
  downloadError,
  onToggleForceJianpu,
  onFlatToSharpAction,
  onDownloadMusicXml,
}: ControlSheetProps) {
  return (
    <section className="sheet" aria-label="简谱控制">
      {features.map((feature) => {
        if (feature.control === 'switch') {
          return (
            <SwitchRow
              key={feature.id}
              feature={feature}
              enabled={forceJianpu}
              busy={forceBusy}
              error={forceError}
              onToggle={onToggleForceJianpu}
            />
          );
        }

        if (feature.id === 'flat-to-sharp') {
          return (
            <TransposeRow
              key={feature.id}
              feature={feature}
              jianpuRendered={jianpuRendered}
              busy={convertBusy}
              notice={convertNotice}
              error={convertError}
              onAction={onFlatToSharpAction}
            />
          );
        }

        if (feature.id === 'download-musicxml') {
          return (
            <div className="sheet-section" key={feature.id}>
              <div className="section-head">
                <span className="section-rule" aria-hidden="true" />
                <span className="section-title">{feature.name}</span>
                <span className="section-symbol" aria-hidden="true">
                  {feature.symbol}
                </span>
              </div>
              <div className="button-row">
                <button
                  type="button"
                  className="button button--primary"
                  disabled={downloadBusy}
                  onClick={onDownloadMusicXml}
                >
                  {downloadBusy ? '准备下载…' : feature.actionLabel}
                </button>
              </div>
              {downloadNotice ? (
                <p className="feedback feedback--notice" role="status">
                  {downloadNotice}
                </p>
              ) : null}
              {downloadError ? (
                <p className="feedback feedback--error" role="alert">
                  {downloadError}
                </p>
              ) : null}
            </div>
          );
        }

        return null;
      })}
    </section>
  );
}

function App() {
  const [forceJianpu, setForceJianpu] = useState(true);
  const [jianpuRendered, setJianpuRendered] = useState(false);
  const [forceBusy, setForceBusy] = useState(false);
  const [forceError, setForceError] = useState('');
  const [convertBusy, setConvertBusy] = useState(false);
  const [convertError, setConvertError] = useState('');
  const [convertNotice, setConvertNotice] = useState('');
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [downloadNotice, setDownloadNotice] = useState('');
  const [detection, setDetection] = useState<Detection>({ status: 'checking' });
  const [activeTabId, setActiveTabId] = useState<number | null>(null);
  const [siteEnabled, setSiteEnabled] = useState(true);
  const [availableFeatures, setAvailableFeatures] = useState<
    readonly SiteFeature[]
  >(PULU_SITE.features);

  useEffect(() => {
    let active = true;

    void getSettings().then((settings) => {
      if (active) {
        setForceJianpu(
          isFeatureEnabled(
            settings,
            PULU_SITE.id,
            PULU_FEATURE_FORCE_JIANPU_ID,
          ),
        );
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!convertNotice) {
      return;
    }

    const timer = window.setTimeout(() => setConvertNotice(''), 2600);

    return () => window.clearTimeout(timer);
  }, [convertNotice]);

  useEffect(() => {
    if (!downloadNotice) {
      return;
    }

    const timer = window.setTimeout(() => setDownloadNotice(''), 4000);

    return () => window.clearTimeout(timer);
  }, [downloadNotice]);

  const inspectActiveTab = useCallback(async () => {
    setDetection({ status: 'checking' });
    setForceError('');
    setConvertError('');
    setConvertNotice('');
    setDownloadError('');
    setDownloadNotice('');
    setJianpuRendered(false);

    try {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab?.id) {
        throw new Error('No active tab');
      }

      setActiveTabId(tab.id);

      const [page, settings, renderState] = await Promise.all([
        browser.tabs.sendMessage<GetPageInfoMessage, PageInfo>(tab.id, {
          type: GET_PAGE_INFO,
        }),
        getSettings(),
        browser.tabs
          .sendMessage<
            { type: typeof GET_PULU_RENDER_STATE },
            PuluRenderStateResponse
          >(tab.id, { type: GET_PULU_RENDER_STATE })
          .catch(() => null),
      ]);
      setJianpuRendered(renderState?.jianpuRendered === true);
      const site = getSupportedSite(page.siteId);

      if (site) {
        setSiteEnabled(isSiteEnabled(settings, site.id));
        setAvailableFeatures(
          site.features.filter((feature) =>
            isFeatureEnabled(settings, site.id, feature.id),
          ),
        );
      } else {
        setSiteEnabled(true);
        setAvailableFeatures([]);
      }

      setDetection(
        site
          ? { status: 'ready', page, site }
          : { status: 'unsupported', page },
      );
    } catch {
      setActiveTabId(null);
      setSiteEnabled(true);
      setAvailableFeatures([]);
      setDetection({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    void inspectActiveTab();
  }, [inspectActiveTab]);

  const openOptions = useCallback(() => {
    void browser.runtime.openOptionsPage();
  }, []);

  const handleToggleForceJianpu = useCallback(
    async (enabled: boolean) => {
      if (!activeTabId) {
        setForceError('未找到当前标签页，请刷新后重试。');
        return;
      }

      setForceJianpu(enabled);
      setForceBusy(true);
      setForceError('');
      setConvertError('');
      setConvertNotice('');

      try {
        await setFeatureEnabled(
          PULU_SITE.id,
          PULU_FEATURE_FORCE_JIANPU_ID,
          enabled,
        );
        const response = await browser.tabs.sendMessage<
          SetPuluForceJianpuMessage,
          SetPuluSettingResponse
        >(activeTabId, {
          type: SET_PULU_FORCE_JIANPU,
          enabled,
        });

        if (!response?.ok) {
          throw new Error('Unsupported page');
        }
      } catch {
        setForceJianpu(!enabled);
        await setFeatureEnabled(
          PULU_SITE.id,
          PULU_FEATURE_FORCE_JIANPU_ID,
          !enabled,
        ).catch(() => {});
        setForceError('切换失败，请刷新页面后重试。');
      } finally {
        setForceBusy(false);
      }
    },
    [activeTabId],
  );

  const handleFlatToSharpAction = useCallback(
    async (action: 'convert' | 'restore') => {
      if (!jianpuRendered) {
        setConvertError('当前页面未显示简谱。');
        return;
      }

      if (!activeTabId) {
        setConvertError('未找到当前标签页，请刷新后重试。');
        return;
      }

      setConvertBusy(true);
      setConvertError('');
      setConvertNotice('');

      try {
        const response = await browser.tabs.sendMessage<
          ApplyPuluFlatToSharpMessage,
          SetPuluSettingResponse
        >(activeTabId, {
          type: APPLY_PULU_FLAT_TO_SHARP,
          action,
        });

        if (!response?.ok) {
          throw new Error('Unsupported page');
        }

        setConvertNotice(action === 'convert' ? '已转为升号' : '已恢复降号');
      } catch {
        setConvertError('操作失败，请刷新页面后重试。');
      } finally {
        setConvertBusy(false);
      }
    },
    [activeTabId, jianpuRendered],
  );

  const status = toStatusView(detection);
  const site = detection.status === 'ready' ? detection.site : null;

  const handleDownloadMusicXml = useCallback(async () => {
    if (!activeTabId) {
      setDownloadError('未找到当前标签页，请刷新后重试。');
      return;
    }

    setDownloadBusy(true);
    setDownloadError('');
    setDownloadNotice('');

    try {
      const response = await browser.tabs.sendMessage<
        DownloadPuluMusicXmlMessage,
        DownloadPuluMusicXmlResponse
      >(activeTabId, { type: DOWNLOAD_PULU_MUSICXML });

      if (!response?.ok) {
        setDownloadError(
          response?.error || '下载失败，请确认当前曲谱已加载完成。',
        );
        return;
      }

      setDownloadNotice(
        response.filename
          ? `已开始下载：${response.filename}`
          : '已开始下载 MusicXML。',
      );
    } catch {
      setDownloadError('下载失败，请刷新页面后重试。');
    } finally {
      setDownloadBusy(false);
    }
  }, [activeTabId]);

  const showSiteDisabled = Boolean(site) && !siteEnabled;

  return (
    <div className="app">
      <header className="header">
        <div className="identity">
          <img className="logo" src="/icon/128.png" alt="" aria-hidden="true" />
          <div className="identity-copy">
            <h1 className="wordmark">JianKey</h1>
            <div className={`status status--${status.tone}`} aria-live="polite">
              <span className="status-dot" aria-hidden="true" />
              <span className="status-text">{status.text}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={openOptions}
          title="打开设置"
          aria-label="打开设置"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.14.37.35.71.6 1 .3.27.7.4 1.1.4H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51.6Z" />
          </svg>
        </button>
      </header>

      {site && siteEnabled ? (
        <ControlSheet
          features={availableFeatures}
          forceJianpu={forceJianpu}
          jianpuRendered={jianpuRendered}
          forceBusy={forceBusy}
          forceError={forceError}
          convertBusy={convertBusy}
          convertNotice={convertNotice}
          convertError={convertError}
          downloadBusy={downloadBusy}
          downloadNotice={downloadNotice}
          downloadError={downloadError}
          onToggleForceJianpu={handleToggleForceJianpu}
          onFlatToSharpAction={handleFlatToSharpAction}
          onDownloadMusicXml={handleDownloadMusicXml}
        />
      ) : null}

      {showSiteDisabled ? (
        <section className="empty">
          <p>{site?.name}已在设置中停用，可打开设置重新开启。</p>
          <button type="button" className="text-button" onClick={openOptions}>
            打开设置
          </button>
        </section>
      ) : null}

      {detection.status === 'unsupported' ? (
        <section className="empty">
          <p>在 PULU 曲谱的曲谱页打开后，即可控制钢琴简谱显示。</p>
          <p className="empty-meta">pulu.kugou.com</p>
        </section>
      ) : null}

      {detection.status === 'error' ? (
        <section className="empty">
          <p>浏览器内置页面不支持检测，刷新页面后再试。</p>
          <button
            type="button"
            className="text-button"
            onClick={() => void inspectActiveTab()}
          >
            重新检测
          </button>
        </section>
      ) : null}
    </div>
  );
}

export default App;
