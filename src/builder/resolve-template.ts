import path from 'node:path';

import type { Template } from '../../vendor/obsidian-clipper/types/types.js';
import type { ClipPayload } from '../types/clip-payload.js';
import { CliError, getErrorMessage } from '../utils/cli-errors.js';
import { matchTemplate } from './match-template.js';
import { loadTemplates } from './template-loader.js';

export interface SelectTemplateOptions {
	url: string;
	schemaOrgData?: unknown;
	sourceLabel?: string;
}

function isTriggerlessTemplate(template: Template): boolean {
	return !template.triggers || template.triggers.length === 0;
}

function getSourceLabel(templatePath?: string): string {
	if (!templatePath) {
		return 'built-in default template';
	}

	return path.resolve(templatePath);
}

export function selectTemplate(
	templates: Template[],
	options: SelectTemplateOptions
): Template {
	const { url, schemaOrgData, sourceLabel = 'loaded templates' } = options;

	if (templates.length === 0) {
		throw new CliError(`No templates were loaded from ${sourceLabel}.`, 2);
	}

	if (templates.length === 1) {
		return templates[0];
	}

	const matchedTemplate = matchTemplate(templates, url, schemaOrgData);
	if (matchedTemplate) {
		return matchedTemplate;
	}

	const triggerlessTemplates = templates.filter(isTriggerlessTemplate);
	if (triggerlessTemplates.length === 1) {
		return triggerlessTemplates[0];
	}

	if (triggerlessTemplates.length > 1) {
		throw new CliError(
			`Template selection is ambiguous for ${url}. No trigger matched among ${templates.length} templates loaded from ${sourceLabel}, and ${triggerlessTemplates.length} triggerless templates remain. Pass --template with a single template file or tighten template triggers.`,
			2
		);
	}

	throw new CliError(
		`No template matched ${url} among ${templates.length} templates loaded from ${sourceLabel}. Add a matching trigger or pass --template with a single template file.`,
		2
	);
}

export async function resolveTemplate(
	templatePath: string | undefined,
	payload: Pick<ClipPayload, 'url' | 'schemaOrgData'>
): Promise<Template> {
	const sourceLabel = getSourceLabel(templatePath);

	let templates: Template[];
	try {
		templates = await loadTemplates(templatePath);
	} catch (error) {
		throw new CliError(
			`Failed to load templates from ${sourceLabel}: ${getErrorMessage(error)}`,
			2
		);
	}

	return selectTemplate(templates, {
		url: payload.url,
		schemaOrgData: payload.schemaOrgData,
		sourceLabel,
	});
}
