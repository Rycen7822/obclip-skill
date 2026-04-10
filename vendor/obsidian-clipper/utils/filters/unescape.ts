// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/unescape.ts
// Vendored on: 2026-04-09
// Patch: none
export const unescape = (str: string): string => str
	.replace(/\\"/g, '"')
	.replace(/\\n/g, '\n');