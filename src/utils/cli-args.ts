import type { CliCommand } from '../types/cli.js';
import { CliError } from './cli-errors.js';

export const HELP_TEXT = `obclip

Usage:
  obclip <url> [--template <file|dir>] [--output <path>] [--open] [--vault <name>] [--uri] [--silent]
               [--browser-executable <path>] [--browser-profile <dir>] [--headful]
               [--settle-ms <ms>] [--wait-selector <css>]
  obclip --help
  obclip --version

Supported options:
  --template <file|dir>
  --output <path>
  --open
  --vault <name>
  --uri
  --silent
  --browser-executable <path>
  --browser-profile <dir>
  --headful
  --settle-ms <ms>
  --wait-selector <css>

Current behavior:
  The CLI performs live DOM extraction through Playwright Chromium.
  By default it uses a temporary browser context and performs a
  lightweight auto-wait for common content roots. Pass
  --browser-executable to run an explicit Chromium binary, and pass
  --browser-profile to keep a persistent browser profile for login state
  and site cookies. Use --settle-ms when a page needs extra time to
  hydrate before extraction, and use --wait-selector when a site needs
  an explicit DOM readiness signal.`;

export const VERSION = '0.1.0';

export function parseArgs(argv: string[]): CliCommand {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    return { kind: 'help' };
  }

  if (argv.includes('--version') || argv.includes('-v')) {
    return { kind: 'version' };
  }

  let url: string | undefined;
  let templatePath: string | undefined;
  let outputPath: string | undefined;
  let open = false;
  let vault: string | undefined;
  let forceUri = false;
  let silent = false;
  let browserExecutablePath: string | undefined;
  let browserProfilePath: string | undefined;
  let headless = true;
  let settleDelayMs: number | undefined;
  let waitSelector: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (!arg) {
      continue;
    }

    if (arg === '--output') {
      outputPath = requireValue(argv, index, '--output');
      index += 1;
      continue;
    }

    if (arg === '--template') {
      templatePath = requireValue(argv, index, '--template');
      index += 1;
      continue;
    }

    if (arg === '--vault') {
      vault = requireValue(argv, index, '--vault');
      index += 1;
      continue;
    }

    if (arg === '--browser-executable') {
      browserExecutablePath = requireValue(argv, index, '--browser-executable');
      index += 1;
      continue;
    }

    if (arg === '--browser-profile') {
      browserProfilePath = requireValue(argv, index, '--browser-profile');
      index += 1;
      continue;
    }

    if (arg === '--settle-ms') {
      settleDelayMs = requireNonNegativeInteger(argv, index, '--settle-ms');
      index += 1;
      continue;
    }

    if (arg === '--wait-selector') {
      waitSelector = requireTrimmedValue(argv, index, '--wait-selector');
      index += 1;
      continue;
    }

    if (arg === '--open') {
      open = true;
      continue;
    }

    if (arg === '--uri') {
      forceUri = true;
      continue;
    }

    if (arg === '--silent') {
      silent = true;
      continue;
    }

    if (arg === '--headful') {
      headless = false;
      continue;
    }

    if (arg.startsWith('-')) {
      throw new CliError(`Unsupported argument: ${arg}`, 2);
    }

    if (url) {
      throw new CliError('Expected exactly one URL argument.', 2);
    }

    url = assertHttpUrl(arg);
  }

  if (!url) {
    throw new CliError('Expected exactly one URL argument.', 2);
  }

  return {
    kind: 'clip',
    url,
    templatePath,
    outputPath,
    open,
    vault,
    forceUri,
    silent,
    browserExecutablePath,
    browserProfilePath,
    headless,
    settleDelayMs,
    waitSelector,
  };
}

function assertHttpUrl(value: string): string {
  let parsed: URL;

  try {
    parsed = new URL(value);
  } catch {
    throw new CliError(`Invalid URL: ${value}`, 2);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new CliError(`Unsupported URL protocol: ${parsed.protocol}`, 2);
  }

  return parsed.toString();
}

function requireValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];

  if (!value || value.startsWith('-')) {
    throw new CliError(`Missing value for ${flag}`, 2);
  }

  return value;
}

function requireTrimmedValue(argv: string[], index: number, flag: string): string {
  const value = requireValue(argv, index, flag).trim();

  if (value.length === 0) {
    throw new CliError(`Missing value for ${flag}`, 2);
  }

  return value;
}

function requireNonNegativeInteger(argv: string[], index: number, flag: string): number {
  const rawValue = argv[index + 1];

  if (rawValue === undefined) {
    throw new CliError(`Missing value for ${flag}`, 2);
  }

  const parsed = Number(rawValue);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new CliError(`Expected ${flag} to be a non-negative integer, received: ${rawValue}`, 2);
  }

  return parsed;
}
