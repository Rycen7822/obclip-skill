import type { Template } from '../../vendor/obsidian-clipper/types/types.js';

function matchTriggerPattern(pattern: string, url: string): boolean {
	if (pattern.startsWith('/') && pattern.endsWith('/')) {
		try {
			return new RegExp(pattern.slice(1, -1)).test(url);
		} catch {
			return false;
		}
	}

	return url.startsWith(pattern);
}

function matchSchemaPattern(pattern: string, schemaOrgData: unknown): boolean {
	const match = pattern.match(/^schema:(@\w+)?(?:\.(.+?))?(?:=(.+))?$/);
	if (!match) {
		return false;
	}

	const [, schemaType, schemaKey, expectedValue] = match;
	if (!schemaType && !schemaKey) {
		return false;
	}

	const schemaArray = Array.isArray(schemaOrgData) ? schemaOrgData : [schemaOrgData];
	const flattened = schemaArray.flatMap((schema) =>
		Array.isArray(schema) ? schema : [schema]
	);

	for (const schema of flattened) {
		if (!schema || typeof schema !== 'object') {
			continue;
		}

		if (schemaType) {
			const typedSchema = schema as Record<string, unknown>;
			const types = Array.isArray(typedSchema['@type'])
				? typedSchema['@type']
				: [typedSchema['@type']];
			if (!types.includes(schemaType.slice(1))) {
				continue;
			}
		}

		if (schemaKey) {
			const keys = schemaKey.split('.');
			let value: unknown = schema;
			for (const key of keys) {
				value =
					value && typeof value === 'object' && key in (value as Record<string, unknown>)
						? (value as Record<string, unknown>)[key]
						: undefined;
			}

			if (expectedValue) {
				if (Array.isArray(value) ? value.includes(expectedValue) : value === expectedValue) {
					return true;
				}
			} else if (value !== undefined) {
				return true;
			}
		} else {
			return true;
		}
	}

	return false;
}

export function matchTemplate(
	templates: Template[],
	url: string,
	schemaOrgData?: unknown
): Template | undefined {
	for (const template of templates) {
		if (!template.triggers) {
			continue;
		}

		for (const trigger of template.triggers) {
			if (!trigger.startsWith('schema:') && matchTriggerPattern(trigger, url)) {
				return template;
			}
		}
	}

	if (schemaOrgData) {
		for (const template of templates) {
			if (!template.triggers) {
				continue;
			}

			for (const trigger of template.triggers) {
				if (trigger.startsWith('schema:') && matchSchemaPattern(trigger, schemaOrgData)) {
					return template;
				}
			}
		}
	}

	return undefined;
}
