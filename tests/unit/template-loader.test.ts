import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, test } from 'vitest';

import { loadTemplates } from '../../src/builder/template-loader.js';

const FIXTURE_DIR = fileURLToPath(
	new URL('../fixtures/template-builder/templates', import.meta.url)
);

describe('loadTemplates', () => {
	test('loads the built-in default template', async () => {
		const templates = await loadTemplates();

		expect(templates).toHaveLength(1);
		expect(templates[0]?.id).toBe('default');
		expect(templates[0]?.behavior).toBe('create');
		expect(templates[0]?.noteContentFormat).toBe('{{content}}');
	});

	test('normalizes fixture templates with missing optional fields', async () => {
		const templates = await loadTemplates(path.join(FIXTURE_DIR, 'minimal.json'));

		expect(templates).toHaveLength(1);
		expect(templates[0]?.id).toBe('minimal');
		expect(templates[0]?.name).toBe('minimal');
		expect(templates[0]?.behavior).toBe('create');
		expect(templates[0]?.path).toBe('');
	});

	test('loads template directories recursively', async () => {
		const templates = await loadTemplates(FIXTURE_DIR);

		expect(templates.some((template) => template.id === 'site-note')).toBe(true);
		expect(
			templates.find((template) => template.id === 'site-note')?.triggers
		).toEqual(['https://nested.example.com/']);
	});

	test('loads template arrays from a single file and synthesizes fallback ids', async () => {
		const templates = await loadTemplates(
			path.join(FIXTURE_DIR, 'support', 'multi.json')
		);

		expect(templates).toHaveLength(2);
		expect(templates[0]?.id).toBe('multi-a');
		expect(templates[0]?.name).toBe('Multi A');
		expect(templates[1]?.id).toBe('multi-2');
		expect(templates[1]?.name).toBe('multi-2');
	});
});
