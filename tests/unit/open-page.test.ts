import path from 'node:path';

import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('playwright', () => ({
  chromium: {
    launch: vi.fn(),
    launchPersistentContext: vi.fn(),
  },
}));

import { chromium } from 'playwright';

import { openPage } from '../../src/browser/open-page.js';

function createMockPage() {
  return {
    setDefaultNavigationTimeout: vi.fn(),
    goto: vi.fn().mockResolvedValue(undefined),
    waitForFunction: vi.fn().mockResolvedValue(undefined),
    waitForSelector: vi.fn().mockResolvedValue(undefined),
    waitForTimeout: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
  };
}

function createMockContext(page: ReturnType<typeof createMockPage>, browser: unknown) {
  return {
    newPage: vi.fn().mockResolvedValue(page),
    pages: vi.fn().mockReturnValue([page]),
    browser: vi.fn().mockReturnValue(browser),
    close: vi.fn().mockResolvedValue(undefined),
  };
}

function createMockBrowser(context: unknown) {
  return {
    newContext: vi.fn().mockResolvedValue(context),
    close: vi.fn().mockResolvedValue(undefined),
  };
}

describe('openPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('launches temporary browser context by default', async () => {
    const page = createMockPage();
    const context = createMockContext(page, null);
    const browser = createMockBrowser(context);

    vi.mocked(chromium.launch).mockResolvedValue(browser as never);

    const session = await openPage('https://example.com/', {
      headless: false,
      browserExecutablePath: process.execPath,
      settleDelayMs: 1234,
    });

    expect(chromium.launch).toHaveBeenCalledWith({
      headless: false,
      executablePath: path.resolve(process.execPath),
    });
    expect(browser.newContext).toHaveBeenCalledWith({ bypassCSP: true });
    expect(page.goto).toHaveBeenCalledWith('https://example.com/', {
      timeout: 30_000,
      waitUntil: 'domcontentloaded',
    });
    expect(page.waitForFunction).toHaveBeenCalledTimes(2);
    expect(page.waitForFunction).toHaveBeenNthCalledWith(
      2,
      expect.any(Function),
      {
        selectors: expect.arrayContaining(['article', 'main article']),
        minTextLength: 40,
      },
      {
        timeout: 2_000,
      }
    );
    expect(page.waitForSelector).not.toHaveBeenCalled();
    expect(page.waitForTimeout).toHaveBeenCalledWith(1234);

    await session.close();

    expect(page.close).toHaveBeenCalledTimes(1);
    expect(context.close).toHaveBeenCalledTimes(1);
    expect(browser.close).toHaveBeenCalledTimes(1);
  });

  test('launches persistent context when browser profile is provided', async () => {
    const page = createMockPage();
    const browser = createMockBrowser(null);
    const context = createMockContext(page, browser);

    vi.mocked(chromium.launchPersistentContext).mockResolvedValue(context as never);

    const session = await openPage('https://example.com/', {
      browserExecutablePath: process.execPath,
      browserProfilePath: '.\\tmp\\obclip-profile',
      headless: false,
      settleDelayMs: 2500,
    });

    expect(chromium.launchPersistentContext).toHaveBeenCalledWith(
      path.resolve('.\\tmp\\obclip-profile'),
      {
        headless: false,
        executablePath: path.resolve(process.execPath),
        bypassCSP: true,
      }
    );
    expect(page.goto).toHaveBeenCalledWith('https://example.com/', {
      timeout: 30_000,
      waitUntil: 'domcontentloaded',
    });
    expect(page.waitForFunction).toHaveBeenCalledTimes(2);
    expect(page.waitForSelector).not.toHaveBeenCalled();
    expect(page.waitForTimeout).toHaveBeenCalledWith(2500);

    await session.close();

    expect(context.close).toHaveBeenCalledTimes(1);
    expect(page.close).not.toHaveBeenCalled();
  });

  test('fails early when browser executable path is missing', async () => {
    await expect(openPage('https://example.com/', {
      browserExecutablePath: '.\\tests\\fixtures\\missing-browser.exe',
    })).rejects.toThrowError('Configured browser executable does not exist');

    expect(chromium.launch).not.toHaveBeenCalled();
    expect(chromium.launchPersistentContext).not.toHaveBeenCalled();
  });

  test('waits for explicit selector when provided', async () => {
    const page = createMockPage();
    const context = createMockContext(page, null);
    const browser = createMockBrowser(context);

    vi.mocked(chromium.launch).mockResolvedValue(browser as never);

    const session = await openPage('https://example.com/', {
      browserExecutablePath: process.execPath,
      waitSelector: 'article',
      settleDelayMs: 0,
    });

    expect(page.waitForFunction).toHaveBeenCalledTimes(1);
    expect(page.waitForSelector).toHaveBeenCalledWith('article', {
      state: 'attached',
      timeout: 30_000,
    });

    await session.close();
  });
});
