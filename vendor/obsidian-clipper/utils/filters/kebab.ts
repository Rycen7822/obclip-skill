// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/kebab.ts
// Vendored on: 2026-04-09
// Patch: none
export const kebab = (str: string): string => str
	.replace(/([a-z])([A-Z])/g, '$1-$2')
	.replace(/[\s_]+/g, '-')
	.toLowerCase();