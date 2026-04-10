import {
	render,
	type AsyncResolver,
	type RenderContext,
} from '../../vendor/obsidian-clipper/utils/renderer.js';
import {
	applyFilterDirect,
	applyFilters,
} from '../../vendor/obsidian-clipper/utils/filters.js';
import {
	extractContentBySelector,
	selectorContentToString,
} from '../../vendor/obsidian-clipper/utils/shared.js';
import { processSimpleVariable } from '../../vendor/obsidian-clipper/utils/variables/simple.js';
import { processSchema } from '../../vendor/obsidian-clipper/utils/variables/schema.js';

export type SelectorProcessor = (match: string, currentUrl: string) => Promise<string>;
export type PromptProcessor = (match: string, currentUrl: string) => Promise<string>;

type DocLike = { querySelectorAll: (selector: string) => any };

const DEFAULT_PROMPT_PROCESSOR: PromptProcessor = async () => '';
const EMPTY_SELECTOR_PROCESSOR: SelectorProcessor = async () => '';

function normalizeCurrentUrl(currentUrl: string): string {
	return currentUrl.replace(/#:~:text=[^&]+(&|$)/, '');
}

export function createAsyncResolver(doc: DocLike): AsyncResolver {
	return async (name: string, _context: RenderContext): Promise<any> => {
		if (name.startsWith('selector:') || name.startsWith('selectorHtml:')) {
			const extractHtml = name.startsWith('selectorHtml:');
			const prefix = extractHtml ? 'selectorHtml:' : 'selector:';
			const selectorPart = name.slice(prefix.length);

			const attrMatch = selectorPart.match(/^(.+?)\?(.+)$/);
			const selector = attrMatch ? attrMatch[1] : selectorPart;
			const attribute = attrMatch ? attrMatch[2] : undefined;

			return extractContentBySelector(
				doc,
				selector.replace(/\\"/g, '"'),
				attribute,
				extractHtml
			);
		}

		return undefined;
	};
}

export function createSelectorProcessor(doc: DocLike): SelectorProcessor {
	return async (match: string, currentUrl: string): Promise<string> => {
		const selectorRegex = /{{(selector|selectorHtml):(.*?)(?:\?(.*?))?(?:\|(.*?))?}}/;
		const matches = match.match(selectorRegex);
		if (!matches) {
			return match;
		}

		const [, selectorType, rawSelector, attribute, filtersString] = matches;
		const extractHtml = selectorType === 'selectorHtml';
		const selector = rawSelector.replace(/\\"/g, '"').replace(/\s+/g, ' ').trim();

		const content = extractContentBySelector(doc, selector, attribute, extractHtml);
		const contentString = selectorContentToString(content);

		return filtersString
			? applyFilters(contentString, filtersString, currentUrl)
			: contentString;
	};
}

export async function compileTemplate(
	text: string,
	variables: Record<string, any>,
	currentUrl: string,
	customAsyncResolver?: AsyncResolver,
	customSelectorProcessor?: SelectorProcessor,
	customPromptProcessor: PromptProcessor = DEFAULT_PROMPT_PROCESSOR
): Promise<string> {
	const normalizedUrl = normalizeCurrentUrl(currentUrl);

	const context: RenderContext = {
		variables,
		currentUrl: normalizedUrl,
		applyFilterDirect,
		asyncResolver: customAsyncResolver ?? (async () => undefined),
	};

	const result = await render(text, context);
	if (result.errors.length > 0) {
		console.error(
			'Template compilation errors:',
			result.errors.map((error) => `Line ${error.line}: ${error.message}`).join('; ')
		);
	}

	if (!result.hasDeferredVariables) {
		return result.output;
	}

	return processVariables(
		result.output,
		variables,
		normalizedUrl,
		customSelectorProcessor ?? EMPTY_SELECTOR_PROCESSOR,
		customPromptProcessor
	);
}

export async function processVariables(
	text: string,
	variables: Record<string, any>,
	currentUrl: string,
	customSelectorProcessor: SelectorProcessor = EMPTY_SELECTOR_PROCESSOR,
	customPromptProcessor: PromptProcessor = DEFAULT_PROMPT_PROCESSOR
): Promise<string> {
	const regex = /{{([\s\S]*?)}}/g;
	let result = text;
	let match: RegExpExecArray | null;

	while ((match = regex.exec(result)) !== null) {
		const fullMatch = match[0];
		const trimmedMatch = match[1].trim();

		let replacement = '';

		if (
			trimmedMatch.startsWith('selector:') ||
			trimmedMatch.startsWith('selectorHtml:')
		) {
			replacement = await customSelectorProcessor(fullMatch, currentUrl);
		} else if (trimmedMatch.startsWith('schema:')) {
			replacement = await processSchema(fullMatch, variables, currentUrl);
		} else if (
			trimmedMatch.startsWith('"') ||
			trimmedMatch.startsWith("'") ||
			trimmedMatch.startsWith('prompt:')
		) {
			replacement = await customPromptProcessor(fullMatch, currentUrl);
		} else {
			replacement = await processSimpleVariable(trimmedMatch, variables, currentUrl);
		}

		result =
			result.substring(0, match.index) +
			replacement +
			result.substring(match.index + fullMatch.length);
		regex.lastIndex = match.index + replacement.length;
	}

	return result;
}
