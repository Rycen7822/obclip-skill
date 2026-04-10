import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

import type {
	Property,
	Template,
} from '../../vendor/obsidian-clipper/types/types.js';
import defaultTemplateJson from '../templates/default.json' with { type: 'json' };

const TEMPLATE_BEHAVIORS = new Set<Template['behavior']>([
	'create',
	'append-specific',
	'append-daily',
	'prepend-specific',
	'prepend-daily',
	'overwrite',
]);

function coerceProperty(raw: unknown): Property | null {
	if (!raw || typeof raw !== 'object') {
		return null;
	}

	const candidate = raw as Record<string, unknown>;
	if (typeof candidate.name !== 'string' || typeof candidate.value !== 'string') {
		return null;
	}

	return {
		id: typeof candidate.id === 'string' ? candidate.id : undefined,
		name: candidate.name,
		value: candidate.value,
		type: typeof candidate.type === 'string' ? candidate.type : undefined,
	};
}

function normalizeTemplate(
	raw: unknown,
	sourcePath: string,
	index: number
): Template {
	if (!raw || typeof raw !== 'object') {
		throw new Error(`Template file is not an object: ${sourcePath}`);
	}

	const candidate = raw as Record<string, unknown>;
	const baseName = path.basename(sourcePath, path.extname(sourcePath));
	const suffix = index > 0 ? `-${index + 1}` : '';
	const id = typeof candidate.id === 'string' && candidate.id.trim() !== ''
		? candidate.id
		: `${baseName}${suffix}`;
	const name = typeof candidate.name === 'string' && candidate.name.trim() !== ''
		? candidate.name
		: `${baseName}${suffix}`;
	const behavior = TEMPLATE_BEHAVIORS.has(candidate.behavior as Template['behavior'])
		? (candidate.behavior as Template['behavior'])
		: 'create';
	const noteNameFormat =
		typeof candidate.noteNameFormat === 'string' && candidate.noteNameFormat.trim() !== ''
			? candidate.noteNameFormat
			: '{{title}}';
	const noteContentFormat =
		typeof candidate.noteContentFormat === 'string'
			? candidate.noteContentFormat
			: '{{content}}';
	const properties = Array.isArray(candidate.properties)
		? candidate.properties.map(coerceProperty).filter((property): property is Property => property !== null)
		: [];

	return {
		id,
		name,
		behavior,
		noteNameFormat,
		path: typeof candidate.path === 'string' ? candidate.path : '',
		noteContentFormat,
		properties,
		triggers: Array.isArray(candidate.triggers)
			? candidate.triggers.filter((trigger): trigger is string => typeof trigger === 'string')
			: undefined,
		vault: typeof candidate.vault === 'string' ? candidate.vault : undefined,
		context: typeof candidate.context === 'string' ? candidate.context : undefined,
	};
}

async function loadTemplateFile(filePath: string): Promise<Template[]> {
	const rawText = await readFile(filePath, 'utf8');
	const parsed = JSON.parse(rawText) as unknown;

	if (Array.isArray(parsed)) {
		return parsed.map((template, index) => normalizeTemplate(template, filePath, index));
	}

	return [normalizeTemplate(parsed, filePath, 0)];
}

async function collectJsonFiles(directoryPath: string): Promise<string[]> {
	const entries = await readdir(directoryPath, { withFileTypes: true });
	const nested = await Promise.all(
		entries.map(async (entry): Promise<string[]> => {
			const entryPath = path.join(directoryPath, entry.name);

			if (entry.isDirectory()) {
				return collectJsonFiles(entryPath);
			}

			if (entry.isFile() && entry.name.toLowerCase().endsWith('.json')) {
				return [entryPath];
			}

			return [];
		})
	);

	return nested
		.flat()
		.sort((left, right) => left.localeCompare(right, 'en'));
}

export async function loadTemplates(templatePath?: string): Promise<Template[]> {
	if (!templatePath) {
		return [normalizeTemplate(defaultTemplateJson, 'default.json', 0)];
	}

	const resolvedPath = path.resolve(templatePath);
	const targetStat = await stat(resolvedPath);

	if (targetStat.isDirectory()) {
		const jsonFiles = await collectJsonFiles(resolvedPath);

		const templates = await Promise.all(
			jsonFiles.map((entry) => loadTemplateFile(entry))
		);
		return templates.flat();
	}

	return loadTemplateFile(resolvedPath);
}
