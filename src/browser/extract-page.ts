import { createRequire } from 'node:module';
import path from 'node:path';

import type { Page } from 'playwright';

import type {
  ClipPayload,
  ExtractPageOptions,
  OpenPageOptions,
} from '../types/clip-payload.js';
import { CliError, getErrorMessage } from '../utils/cli-errors.js';
import { openPage } from './open-page.js';
import { extractPageEval } from './extract-page-eval.js';
import { normalizeHtmlPayload } from './normalize-html.js';

const DEFAULT_PARSE_TIMEOUT_MS = 8_000;
const DEFAULT_SHADOW_TIMEOUT_MS = 3_000;
const moduleRequire =
  typeof require === 'function'
    ? require
    : createRequire(path.join(process.cwd(), 'package.json'));
const DEFUDDLE_BUNDLE_PATH = moduleRequire.resolve('defuddle');

async function ensureDefuddle(page: Page): Promise<void> {
  const hasDefuddle = await page.evaluate(() => typeof (window as { Defuddle?: unknown }).Defuddle === 'function');
  if (hasDefuddle) {
    return;
  }

  await page.addScriptTag({ path: DEFUDDLE_BUNDLE_PATH });

  const injected = await page.evaluate(() => typeof (window as { Defuddle?: unknown }).Defuddle === 'function');
  if (!injected) {
    throw new CliError('Failed to inject Defuddle into the page context.', 1);
  }
}

export async function extractPage(
  page: Page,
  options: ExtractPageOptions = {}
): Promise<ClipPayload> {
  await ensureDefuddle(page);

  try {
    const rawPayload = await page.evaluate(extractPageEval, {
      parseTimeoutMs: options.parseTimeoutMs ?? DEFAULT_PARSE_TIMEOUT_MS,
      shadowTimeoutMs: options.shadowTimeoutMs ?? DEFAULT_SHADOW_TIMEOUT_MS,
    });
    return normalizeHtmlPayload(rawPayload);
  } catch (error) {
    throw new CliError(
      `Failed to extract page content: ${getErrorMessage(error)}`,
      1
    );
  }
}

export async function extractPageFromUrl(
  url: string,
  openPageOptions: OpenPageOptions = {},
  extractPageOptions: ExtractPageOptions = {}
): Promise<ClipPayload> {
  const session = await openPage(url, openPageOptions);

  try {
    return await extractPage(session.page, extractPageOptions);
  } finally {
    await session.close();
  }
}
