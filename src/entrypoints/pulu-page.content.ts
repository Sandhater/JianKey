import { installPuluPage } from '@/pulu/page';

export default defineContentScript({
  matches: ['https://pulu.kugou.com/*'],
  runAt: 'document_start',
  world: 'MAIN',
  main() {
    installPuluPage();
  },
});
