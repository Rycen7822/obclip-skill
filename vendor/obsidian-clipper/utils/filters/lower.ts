// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/lower.ts
// Vendored on: 2026-04-09
// Patch: none
export const lower = (input: string | string[]): string | string[] => {
	const toLowerCase = (str: string): string => {
		return str.toLocaleLowerCase();
	};

	if (Array.isArray(input)) {
		return input.map(toLowerCase);
	} else {
		return toLowerCase(input);
	}
};