// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils\variables\simple.ts
// Vendored on: 2026-04-09
// Patch: none
import { applyFilters } from '../filters.js';
import { resolveVariable, valueToString } from '../resolver.js';

// Function to process a simple variable (without special prefixes)
export async function processSimpleVariable(variableString: string, variables: { [key: string]: any }, currentUrl: string): Promise<string> {
	const [variablePath, ...filterParts] = variableString.split('|').map(part => part.trim());

	// Use unified resolver for variable lookup
	const value = resolveVariable(variablePath, variables);

	// Convert to string for filter processing
	const stringValue = valueToString(value);

	const filtersString = filterParts.join('|');
	return applyFilters(stringValue, filtersString, currentUrl);
}

