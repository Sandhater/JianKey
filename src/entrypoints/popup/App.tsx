import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

import {
  GET_PAGE_INFO,
  type GetPageInfoMessage,
  type PageInfo,
} from '@/utils/messages';
import { getSettings } from '@/utils/settings';

import './App.css';

function App() {
  const [greeting, setGreeting] = useState('');
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const version = browser.runtime.getManifest().version;

  useEffect(() => {
    void getSettings().then((settings) => setGreeting(settings.greeting));
  }, []);

  const openOptions = useCallback(() => {
    void browser.runtime.openOptionsPage();
  }, []);

  const readPageInfo = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab?.id) {
        throw new Error('No active tab');
      }

      const info = await browser.tabs.sendMessage<GetPageInfoMessage, PageInfo>(
        tab.id,
        { type: GET_PAGE_INFO },
      );
      setPageInfo(info);
    } catch {
      setError('无法读取当前页面，请刷新页面后重试（浏览器内置页面不支持）。');
    } finally {
      setLoading(false);
    }
  }, []);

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

      <main className="card">
        <h2>当前页面</h2>
        {pageInfo ? (
          <dl className="page-info">
            <div>
              <dt>标题</dt>
              <dd title={pageInfo.title}>{pageInfo.title || '（无标题）'}</dd>
            </div>
            <div>
              <dt>地址</dt>
              <dd title={pageInfo.url}>{pageInfo.url}</dd>
            </div>
          </dl>
        ) : (
          <p className="muted">
            读取当前标签页的标题和地址，验证内容脚本是否正常注入。
          </p>
        )}
        <button
          type="button"
          className="primary"
          onClick={readPageInfo}
          disabled={loading}
        >
          {loading ? '读取中…' : '读取当前页面'}
        </button>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
      </main>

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
