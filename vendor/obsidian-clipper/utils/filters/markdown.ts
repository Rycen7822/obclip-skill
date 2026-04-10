// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/markdown.ts
// Vendored on: 2026-04-09
// Patch: none
import { createMarkdownContent } from 'defuddle/full';

export const markdown = (str: string, param?: string): string => {
	const baseUrl = param || 'about:blank';
	try {
		return createMarkdownContent(str, baseUrl);
	} catch (error) {
		console.error('Error in createMarkdownContent:', error);
		return str;
	}
};