import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import DefuddleCtor from 'defuddle';
import type { DefuddleOptions, DefuddleResponse } from 'defuddle';
import { parseHTML } from 'linkedom';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';

import {
	buildVariables,
	formatPropertyValue,
	generateFrontmatter,
} from '../../vendor/obsidian-clipper/utils/shared.js';
import { compileTemplate, createAsyncResolver, createSelectorProcessor } from '../../src/builder/template-compiler-cli.js';

const FROZEN_DATE = new Date('2025-01-15T12:00:00Z');
const DEFAULT_DOCUMENT_HTML = '<!DOCTYPE html><html><head></head><body></body></html>';
const FIXTURE_TEMPLATES_DIR = fileURLToPath(
	new URL('../fixtures/template-builder/templates', import.meta.url)
);
const FIXTURE_EXPECTED_DIR = fileURLToPath(
	new URL('../fixtures/template-builder/expected', import.meta.url)
);
const require = createRequire(import.meta.url);
type CreateMarkdownContentFn = (typeof import('defuddle/full'))['createMarkdownContent'];

interface FixtureTemplate {
	noteNameFormat: string;
	noteContentFormat: string;
	properties: { name: string; value: string; type?: string }[];
}

type DefuddleConstructor = new (
	doc: Document,
	options?: DefuddleOptions
) => {
	parse(): DefuddleResponse;
};

type BufferedDocument = Document & {
	open: () => void;
	write: (chunk: string) => void;
	close: () => void;
	implementation: {
		createHTMLDocument: () => Document;
	};
};

const DefuddleClass = DefuddleCtor as unknown as DefuddleConstructor;
const originalWindow = globalThis.window;
const originalDocument = globalThis.document;
const originalDOMParser = globalThis.DOMParser;
const originalWindowDOMParser = globalThis.window?.DOMParser;
let createMarkdownContent: CreateMarkdownContentFn;

function enhanceDocument<T extends Document>(document: T): T {
	if (!document.implementation) {
		Object.defineProperty(document, 'implementation', {
			configurable: true,
			value: {
				createHTMLDocument: () => createBufferedDocument(DEFAULT_DOCUMENT_HTML),
			},
			writable: true,
		});
	}

	return document;
}

function parseDocument(html: string): Document {
	return enhanceDocument(parseHTML(html).document as unknown as Document);
}

function createBufferedDocument(initialHtml = DEFAULT_DOCUMENT_HTML): BufferedDocument {
	let currentDocument = parseDocument(initialHtml);
	let buffer = '';

	const implementation = {
		createHTMLDocument: () => createBufferedDocument(DEFAULT_DOCUMENT_HTML),
	};

	return new Proxy({} as Record<PropertyKey, unknown>, {
		get(_target, property) {
			if (property === 'implementation') {
				return implementation;
			}
			if (property === 'open') {
				return () => {
					buffer = '';
				};
			}
			if (property === 'write') {
				return (chunk: string) => {
					buffer += String(chunk);
				};
			}
			if (property === 'close') {
				return () => {
					currentDocument = parseDocument(buffer || initialHtml);
				};
			}

			const value = Reflect.get(currentDocument as object, property);
			return typeof value === 'function'
				? value.bind(currentDocument)
				: value;
		},
		has(_target, property) {
			return property === 'implementation'
				|| property === 'open'
				|| property === 'write'
				|| property === 'close'
				|| property in currentDocument;
		},
		set(_target, property, value) {
			if (property === 'implementation') {
				return true;
			}
			Reflect.set(currentDocument as object, property, value);
			return true;
		},
	}) as unknown as BufferedDocument;
}

class LinkedomDOMParser {
	parseFromString(html: string): Document {
		return parseDocument(html);
	}
}

beforeAll(() => {
	vi.useFakeTimers({ now: FROZEN_DATE });
	if (typeof globalThis.window === 'undefined') {
		Object.assign(globalThis, { window: globalThis });
	}
	if (!globalThis.document) {
		globalThis.document = createBufferedDocument();
	} else {
		globalThis.document = enhanceDocument(globalThis.document);
	}
	globalThis.window.document = globalThis.document;
	globalThis.DOMParser = LinkedomDOMParser as typeof DOMParser;
	globalThis.window.DOMParser = LinkedomDOMParser as typeof DOMParser;
	({ createMarkdownContent } = require('defuddle/full'));
});

afterAll(() => {
	vi.useRealTimers();
	if (typeof originalWindow === 'undefined') {
		Reflect.deleteProperty(
			globalThis as typeof globalThis & { window?: Window & typeof globalThis },
			'window'
		);
	} else {
		globalThis.window = originalWindow;
	}
	if (typeof originalDocument === 'undefined') {
		Reflect.deleteProperty(
			globalThis as typeof globalThis & { document?: Document },
			'document'
		);
	} else {
		globalThis.document = originalDocument;
	}
	if (typeof originalDOMParser === 'undefined') {
		Reflect.deleteProperty(
			globalThis as typeof globalThis & { DOMParser?: typeof DOMParser },
			'DOMParser'
		);
	} else {
		globalThis.DOMParser = originalDOMParser;
	}
	if (globalThis.window) {
		if (typeof originalWindowDOMParser === 'undefined') {
			Reflect.deleteProperty(
				globalThis.window as Window & { DOMParser?: typeof DOMParser },
				'DOMParser'
			);
		} else {
			globalThis.window.DOMParser = originalWindowDOMParser;
		}
	}
});

async function runFixture(
	html: string,
	url: string,
	template: FixtureTemplate
): Promise<string> {
	const document = parseDocument(html);
	const defuddle = new DefuddleClass(document, { url });
	const defuddleResult = defuddle.parse();
	const markdownContent = createMarkdownContent(defuddleResult.content, url);

	const variables = buildVariables({
		title: defuddleResult.title,
		author: defuddleResult.author,
		content: markdownContent,
		contentHtml: defuddleResult.content,
		url,
		fullHtml: html,
		description: defuddleResult.description,
		favicon: defuddleResult.favicon,
		image: defuddleResult.image,
		published: defuddleResult.published,
		site: defuddleResult.site,
		language: defuddleResult.language,
		wordCount: defuddleResult.wordCount,
		schemaOrgData: defuddleResult.schemaOrgData,
		metaTags: defuddleResult.metaTags,
		extractedContent: defuddleResult.variables,
	});

	const asyncResolver = createAsyncResolver(document);
	const selectorProcessor = createSelectorProcessor(document);
	const compile = (text: string) =>
		compileTemplate(text, variables, url, asyncResolver, selectorProcessor);

	const compiledProperties = await Promise.all(
		template.properties.map(async (property) => {
			let value = await compile(property.value);
			value = formatPropertyValue(value, property.type ?? 'text', property.value);
			return { name: property.name, value };
		})
	);

	const typeMap: Record<string, string> = {};
	for (const property of template.properties) {
		if (property.type) {
			typeMap[property.name] = property.type;
		}
	}

	const frontmatter = generateFrontmatter(compiledProperties, typeMap);
	const content = await compile(template.noteContentFormat);
	return frontmatter ? frontmatter + content : content;
}

function getFixtureNames(): string[] {
	return readdirSync(FIXTURE_TEMPLATES_DIR)
		.filter((entry) => entry.endsWith('.json'))
		.map((entry) => path.basename(entry, '.json'))
		.sort((left, right) => left.localeCompare(right, 'en'));
}

function normalizeCreatedTimestamp(markdown: string): string {
	return markdown.replace(/^created: "([^"]+)"$/m, (_, rawValue: string) => {
		const parsed = new Date(rawValue);
		if (Number.isNaN(parsed.getTime())) {
			return `created: "${rawValue}"`;
		}
		return `created: "${parsed.toISOString()}"`;
	});
}

describe('template builder fixtures', () => {
	const fixtureNames = getFixtureNames();

	test('loads upstream fixture set', () => {
		expect(fixtureNames.length).toBeGreaterThan(0);
	});

	test.each(fixtureNames)('%s', async (fixtureName) => {
		const template = JSON.parse(
			readFileSync(path.join(FIXTURE_TEMPLATES_DIR, `${fixtureName}.json`), 'utf8')
		) as FixtureTemplate;
		const html = readFileSync(
			path.join(FIXTURE_TEMPLATES_DIR, `${fixtureName}.html`),
			'utf8'
		);
		const expected = readFileSync(
			path.join(FIXTURE_EXPECTED_DIR, `${fixtureName}.md`),
			'utf8'
		);

		const metadataMatch = html.match(/<!--\s*(\{"url":.*?\})\s*-->/);
		const metadata = metadataMatch ? JSON.parse(metadataMatch[1]) : { url: 'https://example.com' };

		const result = await runFixture(html, metadata.url, template);
		expect(normalizeCreatedTimestamp(result).trim()).toBe(
			normalizeCreatedTimestamp(expected).trim()
		);
	});
});
