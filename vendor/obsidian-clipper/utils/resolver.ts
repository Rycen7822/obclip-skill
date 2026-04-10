// Vendored from obsidianmd/obsidian-clipper
// Source: src/utils/resolver.ts
// Vendored on: 2026-04-09
// Patch: browser selector resolution is removed; CLI keeps synchronous variable resolution only.

export interface ResolverContext {
	variables: { [key: string]: any };
}

/**
 * Resolve a variable name to its value from the variables context (sync version).
 * Handles:
 * - Simple variables: "title" -> variables["{{title}}"] or variables["title"]
 * - Schema variables: "schema:key" -> variables["{{schema:key}}"]
 * - Nested paths: "author.name" -> variables.author.name
 * - Array access: "items[0]" -> variables.items[0]
 * - Literals: "string", 123, true/false, null
 */
export function resolveVariable(name: string, variables: { [key: string]: any }): any {
	const trimmed = name.trim();

	if (
		(trimmed.startsWith('"') && trimmed.endsWith('"')) ||
		(trimmed.startsWith("'") && trimmed.endsWith("'"))
	) {
		return trimmed.slice(1, -1).replace(/\\(.)/g, '$1');
	}

	if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
		return parseFloat(trimmed);
	}

	if (trimmed === 'true') return true;
	if (trimmed === 'false') return false;
	if (trimmed === 'null') return null;
	if (trimmed === 'undefined') return undefined;

	if (trimmed.startsWith('schema:')) {
		return resolveSchemaVariable(trimmed, variables);
	}

	if (!trimmed.includes('.') && !trimmed.includes('[')) {
		const wrappedValue = variables[`{{${trimmed}}}`];
		if (wrappedValue !== undefined) {
			return wrappedValue;
		}

		if (variables[trimmed] !== undefined) {
			return variables[trimmed];
		}
	}

	return getNestedValue(variables, trimmed);
}

export async function resolveVariableAsync(
	name: string,
	context: ResolverContext
): Promise<any> {
	return resolveVariable(name, context.variables);
}

function resolveSchemaVariable(schemaKey: string, variables: { [key: string]: any }): any {
	let value = variables[`{{${schemaKey}}}`];
	if (value !== undefined) {
		return value;
	}

	const shortKey = schemaKey.replace('schema:', '');
	if (!shortKey.includes('@')) {
		const matchingKey = Object.keys(variables).find(
			(key) => key.includes('@') && key.endsWith(`:${shortKey}}}`)
		);
		if (matchingKey) {
			return variables[matchingKey];
		}
	}

	return undefined;
}

export function getNestedValue(obj: any, path: string): any {
	if (!path || !obj) return undefined;

	const keys = path.split('.');
	return keys.reduce((value, key) => {
		if (value === undefined || value === null) return undefined;

		if (key.includes('[') && key.includes(']')) {
			const match = key.match(/^([^\[]*)\[([^\]]+)\]/);
			if (match) {
				const [, arrayKey, indexStr] = match;
				const baseValue = arrayKey ? value[arrayKey] : value;
				if (Array.isArray(baseValue)) {
					const index = parseInt(indexStr, 10);
					return baseValue[index];
				}

				if (baseValue && typeof baseValue === 'object') {
					return baseValue[indexStr.replace(/^["']|["']$/g, '')];
				}

				return undefined;
			}
		}

		return value[key];
	}, obj);
}

export function valueToString(value: any): string {
	if (value === undefined || value === null) {
		return '';
	}
	if (typeof value === 'object') {
		return JSON.stringify(value);
	}
	return String(value);
}
