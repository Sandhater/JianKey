import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

import {
  DEFAULT_SETTINGS,
  getSettings,
  type Settings,
  setFeatureEnabled,
  setSiteEnabled,
} from '@/utils/settings';
import { SUPPORTED_SITES, type SupportedSite } from '@/utils/sites';

import './App.css';

interface SiteRowProps {
  site: SupportedSite;
  enabled: boolean;
  features: Record<string, boolean>;
  onSiteToggle: (enabled: boolean) => void;
  onFeatureToggle: (featureId: string, enabled: boolean) => void;
}

function SiteRow({
  site,
  enabled,
  features,
  onSiteToggle,
  onFeatureToggle,
}: SiteRowProps) {
  return (
    <div className="site">
      <div className="site-row">
        <div className="site-copy">
          <h3>{site.name}</h3>
          <p>启用后，插件会在此网站生效。</p>
        </div>
        <button
          type="button"
          className={`switch${enabled ? ' is-on' : ''}`}
          role="switch"
          aria-checked={enabled}
          aria-label={`在${site.name}启用插件，当前${enabled ? '已开启' : '已关闭'}`}
          onClick={() => onSiteToggle(!enabled)}
        >
          <span className="switch-thumb" aria-hidden="true" />
        </button>
      </div>
      <ul className="features">
        {site.features.map((feature) => {
          const featureEnabled = features[feature.id] ?? true;

          return (
            <li className="feature-row" key={feature.id}>
              <span className="key-chip" aria-hidden="true">
                {feature.symbol}
              </span>
              <div className="feature-copy">
                <h4>{feature.name}</h4>
                <p>{feature.description}</p>
              </div>
              <button
                type="button"
                className={`switch switch--sm${featureEnabled ? ' is-on' : ''}`}
                role="switch"
                aria-checked={featureEnabled}
                aria-label={`${site.name}的${feature.name}功能，当前${featureEnabled ? '已开启' : '已关闭'}`}
                disabled={!enabled}
                onClick={() => onFeatureToggle(feature.id, !featureEnabled)}
              >
                <span className="switch-thumb" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const version = browser.runtime.getManifest().version;

  useEffect(() => {
    let active = true;

    void getSettings().then((loaded) => {
      if (active) {
        setSettings(loaded);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!saved) {
      return;
    }

    const timer = window.setTimeout(() => setSaved(false), 2000);

    return () => window.clearTimeout(timer);
  }, [saved]);

  const handleSiteToggle = async (site: SupportedSite, enabled: boolean) => {
    setSettings(await setSiteEnabled(site.id, enabled));
    setSaved(true);
  };

  const handleFeatureToggle = async (
    site: SupportedSite,
    featureId: string,
    enabled: boolean,
  ) => {
    setSettings(await setFeatureEnabled(site.id, featureId, enabled));
    setSaved(true);
  };

  return (
    <main className="page">
      <header className="page-header">
        <img className="logo" src="/icon/128.png" alt="" aria-hidden="true" />
        <div>
          <h1>
            <span className="brand-word">JianKey</span> 设置
          </h1>
        </div>
      </header>

      <section className="card" aria-label="功能控制">
        <div className="card-head">
          <span className="field-mark" aria-hidden="true" />
          <h2>功能控制</h2>
          {saved ? (
            <span className="saved" role="status">
              已保存
            </span>
          ) : null}
        </div>

        {SUPPORTED_SITES.map((site) => {
          const siteSettings = settings.sites[site.id] ?? {
            enabled: true,
            features: {},
          };

          return (
            <SiteRow
              key={site.id}
              site={site}
              enabled={siteSettings.enabled}
              features={siteSettings.features}
              onSiteToggle={(enabled) => void handleSiteToggle(site, enabled)}
              onFeatureToggle={(featureId, enabled) =>
                void handleFeatureToggle(site, featureId, enabled)
              }
            />
          );
        })}
      </section>

      <footer className="footer">JianKey v{version} · 支持 PULU 曲谱</footer>
    </main>
  );
}

export default App;
