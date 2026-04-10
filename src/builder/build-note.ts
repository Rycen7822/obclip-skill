import { parseHTML } from 'linkedom';

import type { Template, Property } from '../../vendor/obsidian-clipper/types/types.js';
import {
	buildVariables,
	formatPropertyValue,
	generateFrontmatter,
} from '../../vendor/obsidian-clipper/utils/shared.js';
import type { ClipPayload } from '../types/clip-payload.js';
import { ensureNodeDomShims } from '../utils/node-dom-shim.js';
import {
	compileTemplate,
	createAsyncResolver,
	createSelectorProcessor,
} from './template-compiler-cli.js';

type CreateMarkdownContentFn = (typeof import('defuddle/full'))['createMarkdownContent'];

export interface BuildNoteOptions {
	vaultOverride?: string;
}

export interface BuildNoteResult {
	templateId: string;
	templateName: string;
	behavior: Template['behavior'];
	noteName: string;
	path: string;
	vault: string;
	markdownContent: string;
	frontmatter: string;
	body: string;
	fullContent: string;
	properties: Property[];
	propertyTypes: Record<string, string>;
	variables: Record<string, string>;
}

function parseDocument(html: string): Document {
	return parseHTML(html).document as unknown as Document;
}

function htmlToText(html: string): string {
	if (!html.trim()) {
		return '';
	}

	const { document } = parseHTML(
		`<!DOCTYPE html><html><body>${html}</body></html>`
	);
	return document.body.textContent?.trim() ?? '';
}

async function getCreateMarkdownContent(): Promise<CreateMarkdownContentFn> {
	ensureNodeDomShims();
	const module = await import('defuddle/full');
	return module.createMarkdownContent;
}

function getFullHtmlDocument(payload: ClipPayload): Document {
	if (payload.fullHtml.trim()) {
		return parseDocument(payload.fullHtml);
	}

	return parseDocument('<!DOCTYPE html><html><head></head><body></body></html>');
}

export async function buildNote(
	payload: ClipPayload,
	template: Template,
	options: BuildNoteOptions = {}
): Promise<BuildNoteResult> {
	const createMarkdownContent = await getCreateMarkdownContent();
	const markdownContent = createMarkdownContent(payload.contentHtml, payload.url);
	const selectionText = htmlToText(payload.selectedHtml);
	const document = getFullHtmlDocument(payload);
	const variables = buildVariables({
		title: payload.title,
		author: payload.author,
		content: markdownContent,
		contentHtml: payload.contentHtml,
		url: payload.url,
		fullHtml: payload.fullHtml,
		description: payload.description,
		favicon: payload.favicon,
		image: payload.image,
		published: payload.published,
		site: payload.site,
		language: payload.language,
		wordCount: payload.wordCount,
		selection: selectionText,
		selectionHtml: payload.selectedHtml,
		highlights: payload.highlights,
		schemaOrgData: payload.schemaOrgData,
		metaTags: payload.metaTags,
		extractedContent: payload.extractedContent,
	});

	const asyncResolver = createAsyncResolver(document);
	const selectorProcessor = createSelectorProcessor(document);
	const compile = (text: string) =>
		compileTemplate(text, variables, payload.url, asyncResolver, selectorProcessor);

	const noteName = (await compile(template.noteNameFormat)).trim() || payload.title.trim() || 'Untitled';
	const notePath = (await compile(template.path)).trim();
	const templateVault = template.vault ? (await compile(template.vault)).trim() : '';
	const vault = options.vaultOverride?.trim() || templateVault;

	const compiledProperties = await Promise.all(
		template.properties.map(async (property): Promise<Property | null> => {
			const name = (await compile(property.name)).trim();
			if (!name) {
				return null;
			}

			let value = await compile(property.value);
			value = formatPropertyValue(value, property.type ?? 'text', property.value);

			if (property.type) {
				return {
					name,
					value,
					type: property.type,
				};
			}

			return {
				name,
				value,
			};
		})
	);

	const properties = compiledProperties.filter(
		(property): property is Property => property !== null
	);

	const propertyTypes = properties.reduce<Record<string, string>>((map, property) => {
		if (property.type) {
			map[property.name] = property.type;
		}
		return map;
	}, {});

	const frontmatter = generateFrontmatter(properties, propertyTypes);
	const body = await compile(template.noteContentFormat);
	const fullContent = frontmatter ? `${frontmatter}${body}` : body;

	return {
		templateId: template.id,
		templateName: template.name,
		behavior: template.behavior,
		noteName,
		path: notePath,
		vault,
		markdownContent,
		frontmatter,
		body,
		fullContent,
		properties,
		propertyTypes,
		variables,
	};
}
