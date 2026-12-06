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
        <span className="logo" aria-hidden="true">
          J
        </span>
        <div>
          <h1>JianKey 设置</h1>
          <p>配置扩展在弹窗中展示的问候语。</p>
        </div>
      </header>

      <form className="card" onSubmit={handleSubmit}>
        <label htmlFor="greeting">弹窗问候语</label>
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
          {saved ? <span className="saved">已保存</span> : null}
        </div>
      </form>

      <section className="card tips">
        <h2>开发提示</h2>
        <ul>
          <li>修改代码后，扩展会自动热更新。</li>
          <li>
            在 <code>chrome://extensions</code> 中可以重新加载扩展或查看错误。
          </li>
          <li>
            生产构建产物位于 <code>.output/chrome-mv3</code>
            ，可直接加载为解压扩展。
          </li>
        </ul>
      </section>

      <footer className="footer">JianKey v{version}</footer>
    </main>
  );
}

export default App;
