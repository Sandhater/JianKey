import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  srcDir: 'src',
  publicDir: 'src/public',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'JianKey',
    description: 'JianKey 浏览器扩展',
    permissions: ['storage', 'activeTab'],
  },
});
