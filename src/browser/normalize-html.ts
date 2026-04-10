import { getDomain } from '../../vendor/obsidian-clipper/utils/string-utils.js';
import type {
  ClipMetaTag,
  ClipPayload,
  RawClipPayload,
} from '../types/clip-payload.js';

function normalizeString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function normalizeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function normalizeUrl(value: unknown, baseUrl: string): string {
  const normalized = normalizeString(value).trim();
  if (normalized === '') {
    return '';
  }

  try {
    return baseUrl ? new URL(normalized, baseUrl).toString() : new URL(normalized).toString();
  } catch {
    return normalized;
  }
}

function normalizeMetaTags(value: unknown): ClipMetaTag[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .map((item) => ({
      name: typeof item.name === 'string' ? item.name : null,
      property: typeof item.property === 'string' ? item.property : null,
      content: typeof item.content === 'string' ? item.content : null,
    }));
}

function normalizeExtractedContent(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, entryValue]) => [
      key,
      typeof entryValue === 'string' ? entryValue : String(entryValue ?? ''),
    ])
  );
}

export function normalizeHtmlPayload(raw: RawClipPayload): ClipPayload {
  const url = normalizeString(raw.url);

  return {
    url,
    title: normalizeString(raw.title),
    author: normalizeString(raw.author),
    description: normalizeString(raw.description),
    domain: normalizeString(raw.domain) || getDomain(url),
    favicon: normalizeUrl(raw.favicon, url),
    image: normalizeUrl(raw.image, url),
    parseTime: normalizeNumber(raw.parseTime),
    published: normalizeString(raw.published),
    site: normalizeString(raw.site),
    wordCount: normalizeNumber(raw.wordCount),
    language: normalizeString(raw.language),
    contentHtml: normalizeString(raw.content),
    selectedHtml: normalizeString(raw.selectedHtml),
    extractedContent: normalizeExtractedContent(raw.extractedContent),
    schemaOrgData: raw.schemaOrgData ?? null,
    fullHtml: normalizeString(raw.fullHtml),
    highlights: '',
    metaTags: normalizeMetaTags(raw.metaTags),
  };
}
