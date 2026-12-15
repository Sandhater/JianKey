import { installPuluBridge } from '@/pulu/bridge';

export default defineContentScript({
  matches: ['https://pulu.kugou.com/*'],
  runAt: 'document_start',
  main() {
    installPuluBridge();
  },
});
