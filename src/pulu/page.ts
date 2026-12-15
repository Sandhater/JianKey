import { installAccidentalsFeature } from './features/accidentals';
import { installDownloadFeature } from './features/download';
import { installForceJianpuFeature } from './features/force-jianpu';

export function installPuluPage() {
  installForceJianpuFeature();
  installAccidentalsFeature();
  installDownloadFeature();
}
