import { describe, expect, test } from 'vitest';

import { buildNote } from '../../src/builder/build-note.js';
import type { ClipPayload } from '../../src/types/clip-payload.js';
import type { Template } from '../../vendor/obsidian-clipper/types/types.js';

const payload: ClipPayload = {
	url: 'https://example.com/posts/stage4',
	title: 'Stage 4 Article',
	author: 'Example Author',
	description: 'Stage 4 build-note test fixture.',
	domain: 'example.com',
	favicon: 'https://example.com/favicon.ico',
	image: 'https://example.com/hero.png',
	parseTime: 42,
	published: '2025-01-15',
	site: 'Example Site',
	wordCount: 120,
	language: 'en',
	contentHtml: '<article><p>Hello <strong>world</strong>.</p></article>',
	selectedHtml: '<p>Chosen <em>excerpt</em>.</p>',
	extractedContent: {
		transcript: 'Transcript line',
	},
	schemaOrgData: {
		'@type': 'Article',
		headline: 'Stage 4 Article',
	},
	fullHtml: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta name="description" content="Stage 4 build-note test fixture.">
  </head>
  <body>
    <article>
      <h1 class="headline">Stage 4 Article</h1>
      <div class="category">Engineering</div>
    </article>
  </body>
</html>`,
	highlights: '',
	metaTags: [
		{ name: 'description', content: 'Stage 4 build-note test fixture.' },
	],
};

const template: Template = {
	id: 'stage4',
	name: 'Stage 4 Template',
	behavior: 'append-specific',
	noteNameFormat: '{{selector:.headline}}',
	path: 'Clippings/{{selector:.category}}',
	vault: 'Template Vault',
	noteContentFormat: '# {{title}}\n\n{{selection}}\n\n{{content}}',
	properties: [
		{ name: 'title', value: '{{title}}', type: 'text' },
		{ name: 'category', value: '{{selector:.category}}', type: 'text' },
		{ name: 'source', value: '{{url}}', type: 'text' },
	],
};

describe('buildNote', () => {
	test('builds markdown, frontmatter, and compiled template fields', async () => {
		const note = await buildNote(payload, template, {
			vaultOverride: 'CLI Vault',
		});

		expect(note.templateId).toBe('stage4');
		expect(note.behavior).toBe('append-specific');
		expect(note.noteName).toBe('Stage 4 Article');
		expect(note.path).toBe('Clippings/Engineering');
		expect(note.vault).toBe('CLI Vault');
		expect(note.markdownContent).toContain('Hello **world**.');
		expect(note.frontmatter).toContain('title: "Stage 4 Article"');
		expect(note.frontmatter).toContain('category: "Engineering"');
		expect(note.frontmatter).toContain('source: "https://example.com/posts/stage4"');
		expect(note.body).toContain('# Stage 4 Article');
		expect(note.body).toContain('Chosen excerpt.');
		expect(note.body).toContain('Hello **world**.');
		expect(note.fullContent).toBe(`${note.frontmatter}${note.body}`);
	});

	test('falls back to payload title, keeps template vault, and drops blank property names', async () => {
		const sparseTemplate: Template = {
			id: 'fallbacks',
			name: 'Fallbacks',
			behavior: 'create',
			noteNameFormat: '{{selector:.missing}}',
			path: '',
			vault: '{{site}} Vault',
			noteContentFormat: '{{content}}',
			properties: [
				{ name: '{{selector:.missing}}', value: 'ignored', type: 'text' },
			],
		};

		const note = await buildNote(payload, sparseTemplate);

		expect(note.noteName).toBe('Stage 4 Article');
		expect(note.vault).toBe('Example Site Vault');
		expect(note.properties).toEqual([]);
		expect(note.frontmatter).toBe('');
		expect(note.fullContent).toBe(note.body);
		expect(note.body).toContain('Hello **world**.');
	});
});
