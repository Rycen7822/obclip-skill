import type { Browser, BrowserContext, Page } from 'playwright';

export interface ClipMetaTag {
  name?: string | null;
  property?: string | null;
  content: string | null;
}

export interface RawClipPayload {
  url: string;
  title: string;
  author: string;
  description: string;
  domain: string;
  favicon: string;
  image: string;
  parseTime: number;
  published: string;
  site: string;
  wordCount: number;
  language: string;
  content: string;
  selectedHtml: string;
  extractedContent: Record<string, string>;
  schemaOrgData: unknown;
  fullHtml: string;
  highlights: string[];
  metaTags: ClipMetaTag[];
}

export interface ClipPayload {
  url: string;
  title: string;
  author: string;
  description: string;
  domain: string;
  favicon: string;
  image: string;
  parseTime: number;
  published: string;
  site: string;
  wordCount: number;
  language: string;
  contentHtml: string;
  selectedHtml: string;
  extractedContent: Record<string, string>;
  schemaOrgData: unknown;
  fullHtml: string;
  highlights: string;
  metaTags: ClipMetaTag[];
}

export interface OpenPageOptions {
  headless?: boolean;
  navigationTimeoutMs?: number;
  readyStateTimeoutMs?: number;
  settleDelayMs?: number;
  waitSelector?: string;
  browserExecutablePath?: string;
  browserProfilePath?: string;
}

export interface ExtractPageEvalOptions {
  parseTimeoutMs: number;
  shadowTimeoutMs: number;
}

export interface ExtractPageOptions extends Partial<ExtractPageEvalOptions> {}

export interface BrowserSession {
  browser: Browser | null;
  context: BrowserContext;
  page: Page;
  close: () => Promise<void>;
}
