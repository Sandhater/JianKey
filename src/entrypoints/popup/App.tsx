import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

import {
  GET_PAGE_INFO,
  type GetPageInfoMessage,
  type PageInfo,
  SET_PULU_FORCE_JIANPU,
  type SetPuluForceJianpuMessage,
  type SetPuluForceJianpuResponse,
} from '@/utils/messages';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '@/utils/settings';
import {
  getSupportedSite,
  type SiteFeature,
  SUPPORTED_SITES,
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
  badge: string;
  title: string;
  detail: string;
}

interface FeatureCardProps {
  feature: SiteFeature;
  forceJianpu: boolean;
  forceBusy: boolean;
  forceError: string;
  onToggleForceJianpu: (enabled: boolean) => void;
}

function describePage(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function toStatusView(detection: Detection): StatusView {
  switch (detection.status) {
    case 'checking':
      return {
        tone: 'checking',
        badge: '检测中',
        title: '正在检测当前网站',
        detail: '请稍候…',
      };
    case 'ready':
      return {
        tone: 'supported',
        badge: '已支持',
        title: '已命中支持的网站',
        detail: `${detection.site.name} · ${
          detection.page.title || describePage(detection.page.url)
        }`,
      };
    case 'unsupported': {
      const supportedNames = SUPPORTED_SITES.map((site) => site.name).join(
        '、',
      );

      return {
        tone: 'unsupported',
        badge: '暂不支持',
        title: '未命中支持的网站',
        detail: detection.page
          ? `当前页面为 ${describePage(
              detection.page.url,
            )}，目前支持：${supportedNames}`
          : `目前支持：${supportedNames}`,
      };
    }
    case 'error':
      return {
        tone: 'error',
        badge: '检测失败',
        title: '无法检测当前网站',
        detail: '请刷新页面后重试，浏览器内置页面不支持检测。',
      };
  }
}

function FeatureCard({
  feature,
  forceJianpu,
  forceBusy,
  forceError,
  onToggleForceJianpu,
}: FeatureCardProps) {
  const [notice, setNotice] = useState('');

  return (
    <article className="card feature">
      <div className="feature-header">
        <span className="feature-glyph" aria-hidden="true">
          {feature.symbol}
        </span>
        <div className="feature-copy">
          <h3>{feature.name}</h3>
          <p>{feature.description}</p>
        </div>
      </div>

      {feature.control === 'switch' ? (
        <>
          <div className="switch-row">
            <span className={`switch-state${forceJianpu ? ' is-on' : ''}`}>
              {forceJianpu ? '已开启' : '已关闭'}
            </span>
            <button
              type="button"
              className={`switch${forceJianpu ? ' is-on' : ''}`}
              role="switch"
              aria-checked={forceJianpu}
              aria-label={`${feature.name}，当前${
                forceJianpu ? '已开启' : '已关闭'
              }`}
              disabled={forceBusy}
              onClick={() => onToggleForceJianpu(!forceJianpu)}
            >
              <span className="switch-thumb" aria-hidden="true" />
            </button>
          </div>

          <p className="feature-hint">切换后会自动刷新当前页面。</p>

          {forceError ? (
            <p className="feature-error" role="alert">
              {forceError}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <button
            type="button"
            className="primary"
            onClick={() =>
              setNotice(`${feature.name}能力正在开发中，将在后续版本接入。`)
            }
          >
            {feature.actionLabel}
          </button>

          {notice ? (
            <p className="notice" role="status">
              {notice}
            </p>
          ) : null}
        </>
      )}
    </article>
  );
}

function App() {
  const [greeting, setGreeting] = useState('');
  const [forceJianpu, setForceJianpu] = useState(
    DEFAULT_SETTINGS.puluForceJianpu,
  );
  const [forceBusy, setForceBusy] = useState(false);
  const [forceError, setForceError] = useState('');
  const [detection, setDetection] = useState<Detection>({ status: 'checking' });
  const [activeTabId, setActiveTabId] = useState<number | null>(null);
  const version = browser.runtime.getManifest().version;

  useEffect(() => {
    let active = true;

    void getSettings().then((settings) => {
      if (active) {
        setGreeting(settings.greeting);
        setForceJianpu(settings.puluForceJianpu);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const inspectActiveTab = useCallback(async () => {
    setDetection({ status: 'checking' });
    setForceError('');

    try {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab?.id) {
        throw new Error('No active tab');
      }

      setActiveTabId(tab.id);

      const page = await browser.tabs.sendMessage<GetPageInfoMessage, PageInfo>(
        tab.id,
        { type: GET_PAGE_INFO },
      );
      const site = getSupportedSite(page.siteId);

      setDetection(
        site
          ? { status: 'ready', page, site }
          : { status: 'unsupported', page },
      );
    } catch {
      setActiveTabId(null);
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

      try {
        await saveSettings({ puluForceJianpu: enabled });
        const response = await browser.tabs.sendMessage<
          SetPuluForceJianpuMessage,
          SetPuluForceJianpuResponse
        >(activeTabId, {
          type: SET_PULU_FORCE_JIANPU,
          enabled,
        });

        if (!response?.ok) {
          throw new Error('Unsupported page');
        }
      } catch {
        setForceJianpu(!enabled);
        await saveSettings({ puluForceJianpu: !enabled }).catch(() => {});
        setForceError('切换失败，请刷新页面后重试。');
      } finally {
        setForceBusy(false);
      }
    },
    [activeTabId],
  );

  const status = toStatusView(detection);
  const site = detection.status === 'ready' ? detection.site : null;

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="logo" aria-hidden="true">
            J
          </span>
          <div className="brand-text">
            <h1>JianKey</h1>
            <p>{greeting || '正在加载…'}</p>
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
            width="16"
            height="16"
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

      <section className={`card site-card site-card--${status.tone}`}>
        <div className="site-card-header">
          <h2>当前网站</h2>
          <span className={`site-badge site-badge--${status.tone}`}>
            {status.badge}
          </span>
        </div>
        <div className="site-summary">
          <span className="site-dot" aria-hidden="true" />
          <div className="site-body" aria-live="polite">
            <span className="site-title">{status.title}</span>
            <span className="site-detail" title={status.detail}>
              {status.detail}
            </span>
          </div>
          {detection.status === 'error' ? (
            <button
              type="button"
              className="site-retry"
              onClick={() => void inspectActiveTab()}
            >
              重新检测
            </button>
          ) : null}
        </div>
      </section>

      {site ? (
        <section className="features">
          <h2 className="section-title">可用功能</h2>
          {site.features.map((feature) => (
            <FeatureCard
              key={feature.id}
              feature={feature}
              forceJianpu={forceJianpu}
              forceBusy={forceBusy}
              forceError={feature.control === 'switch' ? forceError : ''}
              onToggleForceJianpu={handleToggleForceJianpu}
            />
          ))}
        </section>
      ) : null}

      <footer className="footer">
        <span>v{version}</span>
        <button type="button" className="link" onClick={openOptions}>
          打开设置
        </button>
      </footer>
    </div>
  );
}

export default App;
