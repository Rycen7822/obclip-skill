// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/pascal.ts
// Vendored on: 2026-04-09
// Patch: none
export const pascal = (str: string) => str
	.replace(/[\s_-]+(.)/g, (_, c) => c.toUpperCase())
	.replace(/^(.)/, c => c.toUpperCase());