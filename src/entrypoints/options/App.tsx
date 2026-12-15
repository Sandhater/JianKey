import { type FormEvent, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

import { DEFAULT_SETTINGS, getSettings, saveSettings } from '@/utils/settings';

import './App.css';

function App() {
  const [greeting, setGreeting] = useState(DEFAULT_SETTINGS.greeting);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const version = browser.runtime.getManifest().version;

  useEffect(() => {
    let active = true;

    void getSettings().then((settings) => {
      if (active) {
        setGreeting(settings.greeting);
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    await saveSettings({
      greeting: greeting.trim() || DEFAULT_SETTINGS.greeting,
    });
    setSaving(false);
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
          <p>让曲谱按你的习惯显示。</p>
        </div>
      </header>

      <form className="card" onSubmit={handleSubmit}>
        <div className="field-head">
          <span className="field-mark" aria-hidden="true" />
          <label htmlFor="greeting">弹窗问候语</label>
          <span className="field-hint">显示在弹窗底部</span>
        </div>
        <input
          id="greeting"
          value={greeting}
          maxLength={40}
          placeholder={DEFAULT_SETTINGS.greeting}
          onChange={(event) => setGreeting(event.target.value)}
        />
        <div className="actions">
          <button type="submit" className="primary" disabled={saving}>
            {saving ? '保存中…' : '保存'}
          </button>
          {saved ? (
            <span className="saved" role="status">
              已保存
            </span>
          ) : null}
        </div>
      </form>

      <footer className="footer">JianKey v{version} · 支持 PULU 曲谱</footer>
    </main>
  );
}

export default App;
