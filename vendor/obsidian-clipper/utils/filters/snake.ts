// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/snake.ts
// Vendored on: 2026-04-09
// Patch: none
export const snake = (str: string) => str
	.replace(/([a-z])([A-Z])/g, '$1_$2')
	.replace(/[\s-]+/g, '_')
	.toLowerCase();