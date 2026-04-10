import { access } from 'node:fs/promises';
import path from 'node:path';

import { chromium } from 'playwright';

import type { BrowserSession, OpenPageOptions } from '../types/clip-payload.js';
import { CliError, getErrorMessage } from '../utils/cli-errors.js';

const DEFAULT_NAVIGATION_TIMEOUT_MS = 30_000;
const DEFAULT_READY_STATE_TIMEOUT_MS = 10_000;
const DEFAULT_SETTLE_DELAY_MS = 500;
const DEFAULT_AUTO_WAIT_TIMEOUT_MS = 2_000;
const DEFAULT_AUTO_WAIT_MIN_TEXT_LENGTH = 40;
const DEFAULT_AUTO_WAIT_SELECTORS = [
  'main article',
  '[role="main"] article',
  'article',
  '[itemprop="articleBody"]',
  '[data-testid="primaryColumn"] article',
  '[data-testid="tweetText"]',
];

async function closeQuietly(closeable: { close: () => Promise<void> } | undefined): Promise<void> {
  if (!closeable) {
    return;
  }

  try {
    await closeable.close();
  } catch {
    // Best effort cleanup only.
  }
}

async function resolveExecutablePath(executablePath: string | undefined): Promise<string | undefined> {
  if (!executablePath) {
    return undefined;
  }

  const resolvedPath = path.resolve(executablePath);

  try {
    await access(resolvedPath);
  } catch {
    throw new CliError(`Configured browser executable does not exist: ${resolvedPath}`, 2);
  }

  return resolvedPath;
}

async function waitForExplicitSelector(
  page: BrowserSession['page'],
  waitSelector: string,
  timeoutMs: number
): Promise<void> {
  try {
    await page.waitForSelector(waitSelector, {
      state: 'attached',
      timeout: timeoutMs,
    });
  } catch (error) {
    throw new CliError(
      `Failed while waiting for selector "${waitSelector}": ${getErrorMessage(error)}`,
      1
    );
  }
}

async function waitForAutoContentRoot(page: BrowserSession['page']): Promise<void> {
  try {
    await page.waitForFunction(
      ({ selectors, minTextLength }) => {
        const hasMeaningfulContent = (element: Element): boolean => {
          const text = element.textContent?.replace(/\s+/g, ' ').trim() ?? '';

          if (text.length >= minTextLength) {
            return true;
          }

          return element.querySelector('p, img, video, blockquote, pre, code') !== null;
        };

        return selectors.some((selector) =>
          Array.from(document.querySelectorAll(selector)).some((element) =>
            hasMeaningfulContent(element)
          )
        );
      },
      {
        selectors: DEFAULT_AUTO_WAIT_SELECTORS,
        minTextLength: DEFAULT_AUTO_WAIT_MIN_TEXT_LENGTH,
      },
      {
        timeout: DEFAULT_AUTO_WAIT_TIMEOUT_MS,
      }
    );
  } catch {
    // Auto-wait is best effort only. If no candidate becomes meaningful in
    // time, we continue with the existing extraction path.
  }
}

export async function openPage(
  url: string,
  options: OpenPageOptions = {}
): Promise<BrowserSession> {
  const navigationTimeoutMs =
    options.navigationTimeoutMs ?? DEFAULT_NAVIGATION_TIMEOUT_MS;
  const readyStateTimeoutMs =
    options.readyStateTimeoutMs ?? DEFAULT_READY_STATE_TIMEOUT_MS;
  const settleDelayMs = options.settleDelayMs ?? DEFAULT_SETTLE_DELAY_MS;
  const headless = options.headless ?? true;
  const waitSelector = options.waitSelector?.trim() || undefined;
  const browserProfilePath = options.browserProfilePath
    ? path.resolve(options.browserProfilePath)
    : undefined;

  let browser: BrowserSession['browser'] | undefined;
  let context: BrowserSession['context'] | undefined;
  let page: BrowserSession['page'] | undefined;

  try {
    const executablePath = await resolveExecutablePath(options.browserExecutablePath);

    if (browserProfilePath) {
      context = await chromium.launchPersistentContext(browserProfilePath, {
        headless,
        executablePath,
        bypassCSP: true,
      });
      browser = context.browser();
      page = context.pages()[0] ?? await context.newPage();
    } else {
      browser = await chromium.launch({ headless, executablePath });
      context = await browser.newContext({ bypassCSP: true });
      page = await context.newPage();
    }

    page.setDefaultNavigationTimeout(navigationTimeoutMs);

    await page.goto(url, {
      timeout: navigationTimeoutMs,
      waitUntil: 'domcontentloaded',
    });

    try {
      await page.waitForFunction(() => document.readyState === 'complete', undefined, {
        timeout: readyStateTimeoutMs,
      });
    } catch {
      // Some pages never reach complete because of long-lived resources. The
      // DOM is already available after domcontentloaded, so we keep going.
    }

    if (waitSelector) {
      await waitForExplicitSelector(page, waitSelector, navigationTimeoutMs);
    } else {
      await waitForAutoContentRoot(page);
    }

    if (settleDelayMs > 0) {
      await page.waitForTimeout(settleDelayMs);
    }

    const close = async (): Promise<void> => {
      if (browserProfilePath) {
        await closeQuietly(context);
        return;
      }

      await closeQuietly(page);
      await closeQuietly(context);
      await closeQuietly(browser ?? undefined);
    };

    return { browser: browser ?? null, context, page, close };
  } catch (error) {
    if (browserProfilePath) {
      await closeQuietly(context);
    } else {
      await closeQuietly(page);
      await closeQuietly(context);
      await closeQuietly(browser ?? undefined);
    }

    if (error instanceof CliError) {
      throw error;
    }

    throw new CliError(
      `Failed to open page ${url}: ${getErrorMessage(error)}`,
      1
    );
  }
}
