// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/first.ts
// Vendored on: 2026-04-09
// Patch: plain strings no longer log JSON parse noise in CLI mode
export const first = (str: string): string => {
	// Return empty string as-is without attempting to parse
	if (str === '') {
		return str;
	}

	try {
		const array = JSON.parse(str);
		if (Array.isArray(array) && array.length > 0) {
			return array[0].toString();
		}
	} catch {
		return str;
	}
	return str;
};
