// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/camel.ts
// Vendored on: 2026-04-09
// Patch: none
export const camel = (str: string): string => str
	.replace(/(?:^\w|[A-Z]|\b\w)/g, (letter, index) => 
		index === 0 ? letter.toLowerCase() : letter.toUpperCase()
	)
	.replace(/[\s_-]+/g, '');