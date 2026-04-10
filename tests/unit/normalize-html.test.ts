import { describe, expect, test } from 'vitest';

import { normalizeHtmlPayload } from '../../src/browser/normalize-html.js';
import type { RawClipPayload } from '../../src/types/clip-payload.js';

const rawPayload: RawClipPayload = {
	url: 'https://example.com/articles/test',
	title: 'Example',
	author: '',
	description: '',
	domain: '',
	favicon: '/favicon.ico',
	image: '../assets/cover.jpg',
	parseTime: 0,
	published: '',
	site: '',
	wordCount: 0,
	language: 'en',
	content: '<p>Example</p>',
	selectedHtml: '',
	extractedContent: {},
	schemaOrgData: null,
	fullHtml: '<html></html>',
	highlights: [],
	metaTags: [],
};

describe('normalizeHtmlPayload', () => {
	test('normalizes relative metadata URLs against the page URL', () => {
		const payload = normalizeHtmlPayload(rawPayload);

		expect(payload.domain).toBe('example.com');
		expect(payload.favicon).toBe('https://example.com/favicon.ico');
		expect(payload.image).toBe('https://example.com/assets/cover.jpg');
		expect(payload.highlights).toBe('');
	});
});
