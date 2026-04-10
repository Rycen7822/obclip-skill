// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/last.ts
// Vendored on: 2026-04-09
// Patch: none
export const last = (str: string): string => {
	// Return empty string as-is without attempting to parse
	if (str === '') {
		return str;
	}

	try {
		const array = JSON.parse(str);
		if (Array.isArray(array) && array.length > 0) {
			return array[array.length - 1].toString();
		}
	} catch (error) {
		console.error('Error parsing JSON in last filter:', error);
	}
	return str;
};