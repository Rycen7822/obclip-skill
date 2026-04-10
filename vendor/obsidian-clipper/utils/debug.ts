// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/debug.ts
// Vendored on: 2026-04-09
// Patch: browser storage and window bindings are removed; CLI debug helpers are no-op.

export const toggleDebug = (_filterName: string): void => {
	// No-op in CLI mode.
};

export const debugLog = (_filterName: string, ..._args: any[]): void => {
	// No-op in CLI mode.
};

export const isDebugMode = (): boolean => false;
