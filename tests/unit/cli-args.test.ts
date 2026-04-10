import { describe, expect, test } from 'vitest';

import { parseArgs } from '../../src/utils/cli-args.js';

describe('cli args', () => {
  test('parses real chromium options', () => {
    const command = parseArgs([
      'https://example.com/article',
      '--browser-executable',
      'D:\\app\\chrome-win\\chrome.exe',
      '--browser-profile',
      'D:\\obclip-chromium-profile',
      '--headful',
      '--settle-ms',
      '5000',
      '--wait-selector',
      'article',
      '--template',
      '.\\templates',
    ]);

    expect(command).toEqual({
      kind: 'clip',
      url: 'https://example.com/article',
      templatePath: '.\\templates',
      outputPath: undefined,
      open: false,
      vault: undefined,
      forceUri: false,
      silent: false,
      browserExecutablePath: 'D:\\app\\chrome-win\\chrome.exe',
      browserProfilePath: 'D:\\obclip-chromium-profile',
      headless: false,
      settleDelayMs: 5000,
      waitSelector: 'article',
    });
  });

  test('defaults to headless temporary mode', () => {
    const command = parseArgs(['https://example.com']);

    expect(command).toEqual({
      kind: 'clip',
      url: 'https://example.com/',
      templatePath: undefined,
      outputPath: undefined,
      open: false,
      vault: undefined,
      forceUri: false,
      silent: false,
      browserExecutablePath: undefined,
      browserProfilePath: undefined,
      headless: true,
      settleDelayMs: undefined,
      waitSelector: undefined,
    });
  });

  test('rejects missing browser executable value', () => {
    expect(() => parseArgs([
      'https://example.com',
      '--browser-executable',
    ])).toThrowError('Missing value for --browser-executable');
  });

  test('rejects invalid settle ms value', () => {
    expect(() => parseArgs([
      'https://example.com',
      '--settle-ms',
      '-1',
    ])).toThrowError('Expected --settle-ms to be a non-negative integer');
  });

  test('rejects missing wait selector value', () => {
    expect(() => parseArgs([
      'https://example.com',
      '--wait-selector',
    ])).toThrowError('Missing value for --wait-selector');
  });
});
