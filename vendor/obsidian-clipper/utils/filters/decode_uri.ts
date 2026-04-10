// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/filters/decode_uri.ts
// Vendored on: 2026-04-09
// Patch: none
export const decode_uri = (str: string): string => {
	try {
		return decodeURIComponent(str);
	} catch {
		// If decoding fails (e.g., malformed URI), return the original string
		return str;
	}
};
