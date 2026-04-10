import { describe, expect, test } from 'vitest';

import type { Template } from '../../vendor/obsidian-clipper/types/types.js';
import { matchTemplate } from '../../src/builder/match-template.js';

const BASE_TEMPLATE: Template = {
	id: 'default',
	name: 'Default',
	behavior: 'create',
	noteNameFormat: '{{title}}',
	path: '',
	noteContentFormat: '{{content}}',
	properties: [],
};

describe('matchTemplate', () => {
	test('matches URL prefix triggers before schema triggers', () => {
		const templates: Template[] = [
			{
				...BASE_TEMPLATE,
				id: 'prefix',
				name: 'Prefix',
				triggers: ['https://example.com/articles/'],
			},
			{
				...BASE_TEMPLATE,
				id: 'schema',
				name: 'Schema',
				triggers: ['schema:@Article'],
			},
		];

		const matched = matchTemplate(
			templates,
			'https://example.com/articles/test',
			{ '@type': 'Article' }
		);

		expect(matched?.id).toBe('prefix');
	});

	test('matches regex URL triggers', () => {
		const templates: Template[] = [
			{
				...BASE_TEMPLATE,
				id: 'regex',
				name: 'Regex',
				triggers: ['/^https:\\/\\/example\\.com\\/video\\//'],
			},
		];

		const matched = matchTemplate(templates, 'https://example.com/video/123');

		expect(matched?.id).toBe('regex');
	});

	test('matches schema triggers when URL triggers do not match', () => {
		const templates: Template[] = [
			{
				...BASE_TEMPLATE,
				id: 'recipe',
				name: 'Recipe',
				triggers: ['schema:@Recipe.name'],
			},
		];

		const matched = matchTemplate(templates, 'https://example.com/food', {
			'@type': 'Recipe',
			name: 'Pasta',
		});

		expect(matched?.id).toBe('recipe');
	});

	test('matches nested schema keys with expected values', () => {
		const templates: Template[] = [
			{
				...BASE_TEMPLATE,
				id: 'article-author',
				name: 'Article Author',
				triggers: ['schema:@Article.author.name=Codex Integration'],
			},
		];

		const matched = matchTemplate(templates, 'https://example.com/post', [
			{
				'@type': ['Article', 'NewsArticle'],
				author: {
					name: 'Codex Integration',
				},
			},
		]);

		expect(matched?.id).toBe('article-author');
	});

	test('ignores invalid regex triggers and continues to later candidates', () => {
		const templates: Template[] = [
			{
				...BASE_TEMPLATE,
				id: 'broken',
				name: 'Broken',
				triggers: ['/([invalid/'],
			},
			{
				...BASE_TEMPLATE,
				id: 'fallback-prefix',
				name: 'Fallback Prefix',
				triggers: ['https://example.com/articles/'],
			},
		];

		const matched = matchTemplate(templates, 'https://example.com/articles/test');

		expect(matched?.id).toBe('fallback-prefix');
	});
});
