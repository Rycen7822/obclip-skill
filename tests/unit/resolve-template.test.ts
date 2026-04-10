import { fileURLToPath } from 'node:url';

import { describe, expect, test } from 'vitest';

import { resolveTemplate, selectTemplate } from '../../src/builder/resolve-template.js';
import { CliError } from '../../src/utils/cli-errors.js';
import type { Template } from '../../vendor/obsidian-clipper/types/types.js';

const BASE_TEMPLATE: Template = {
	id: 'default',
	name: 'Default',
	behavior: 'create',
	noteNameFormat: '{{title}}',
	path: '',
	noteContentFormat: '{{content}}',
	properties: [],
};

const MISSING_TEMPLATE_PATH = fileURLToPath(
	new URL('../fixtures/missing-template.json', import.meta.url)
);
const INVALID_TEMPLATE_PATH = fileURLToPath(
	new URL('../fixtures/invalid-template.json', import.meta.url)
);

describe('selectTemplate', () => {
	test('returns the only loaded template', () => {
		const selected = selectTemplate([BASE_TEMPLATE], {
			url: 'https://example.com/article',
		});

		expect(selected.id).toBe('default');
	});

	test('uses a matching trigger before triggerless fallback', () => {
		const selected = selectTemplate(
			[
				BASE_TEMPLATE,
				{
					...BASE_TEMPLATE,
					id: 'matched',
					name: 'Matched',
					triggers: ['https://example.com/articles/'],
				},
			],
			{
				url: 'https://example.com/articles/123',
				sourceLabel: 'fixture templates',
			}
		);

		expect(selected.id).toBe('matched');
	});

	test('falls back to the only triggerless template when no trigger matches', () => {
		const selected = selectTemplate(
			[
				{
					...BASE_TEMPLATE,
					id: 'site',
					name: 'Site',
					triggers: ['https://news.example.com/'],
				},
				BASE_TEMPLATE,
			],
			{
				url: 'https://example.com/article',
				sourceLabel: 'fixture templates',
			}
		);

		expect(selected.id).toBe('default');
	});

	test('throws when multiple triggerless templates remain after no match', () => {
		expect(() =>
			selectTemplate(
				[
					BASE_TEMPLATE,
					{
						...BASE_TEMPLATE,
						id: 'fallback-2',
						name: 'Fallback 2',
					},
				],
				{
					url: 'https://example.com/article',
					sourceLabel: 'fixture templates',
				}
			)
		).toThrowError(CliError);

		expect(() =>
			selectTemplate(
				[
					BASE_TEMPLATE,
					{
						...BASE_TEMPLATE,
						id: 'fallback-2',
						name: 'Fallback 2',
					},
				],
				{
					url: 'https://example.com/article',
					sourceLabel: 'fixture templates',
				}
			)
		).toThrowError(/Template selection is ambiguous/);
	});

	test('throws when no trigger matches and no triggerless fallback exists', () => {
		expect(() =>
			selectTemplate(
				[
					{
						...BASE_TEMPLATE,
						id: 'site-a',
						name: 'Site A',
						triggers: ['https://a.example.com/'],
					},
					{
						...BASE_TEMPLATE,
						id: 'site-b',
						name: 'Site B',
						triggers: ['https://b.example.com/'],
					},
				],
				{
					url: 'https://example.com/article',
					sourceLabel: 'fixture templates',
				}
			)
		).toThrowError(/No template matched/);
	});
});

describe('resolveTemplate', () => {
	test('wraps template loading failures as CLI errors', async () => {
		await expect(
			resolveTemplate(MISSING_TEMPLATE_PATH, {
				url: 'https://example.com/article',
				schemaOrgData: undefined,
			})
		).rejects.toMatchObject({
			name: 'CliError',
			exitCode: 2,
			message: expect.stringContaining('Failed to load templates from'),
		});
	});

	test('wraps invalid template JSON as a CLI error', async () => {
		await expect(
			resolveTemplate(INVALID_TEMPLATE_PATH, {
				url: 'https://example.com/article',
				schemaOrgData: undefined,
			})
		).rejects.toMatchObject({
			name: 'CliError',
			exitCode: 2,
			message: expect.stringContaining('Failed to load templates from'),
		});
	});
});
