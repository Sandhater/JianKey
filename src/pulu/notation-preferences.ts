import { browser } from 'wxt/browser';

import {
  createDefaultPuluNotationDirections,
  normalizePuluNotationDirections,
  type PuluNotationDirections,
} from './enharmonic';

const PULU_NOTATION_DIRECTIONS_KEY = 'puluNotationDirections';

export async function getPuluNotationDirections(): Promise<PuluNotationDirections> {
  try {
    const result = await browser.storage.local.get(
      PULU_NOTATION_DIRECTIONS_KEY,
    );

    return normalizePuluNotationDirections(
      result[PULU_NOTATION_DIRECTIONS_KEY],
    );
  } catch {
    return createDefaultPuluNotationDirections();
  }
}

export async function savePuluNotationDirections(
  directions: PuluNotationDirections,
): Promise<void> {
  await browser.storage.local.set({
    [PULU_NOTATION_DIRECTIONS_KEY]: normalizePuluNotationDirections(directions),
  });
}
