import { parseHTML } from 'linkedom';

const DEFAULT_HTML = '<!DOCTYPE html><html><head></head><body></body></html>';

type BufferedDocument = Document & {
	open: () => void;
	write: (chunk: string) => void;
	close: () => void;
	implementation: {
		createHTMLDocument: () => Document;
	};
};

function enhanceDocument<T extends Document>(document: T): T {
	if (!document.implementation) {
		Object.defineProperty(document, 'implementation', {
			configurable: true,
			value: {
				createHTMLDocument: () => createBufferedDocument(DEFAULT_HTML),
			},
			writable: true,
		});
	}

	return document;
}

function parseDocument(html: string): Document {
	return enhanceDocument(parseHTML(html).document as unknown as Document);
}

function createBufferedDocument(initialHtml = DEFAULT_HTML): BufferedDocument {
	let currentDocument = parseDocument(initialHtml);
	let buffer = '';

	const implementation = {
		createHTMLDocument: () => createBufferedDocument(DEFAULT_HTML),
	};

	return new Proxy({} as Record<PropertyKey, unknown>, {
		get(_target, property) {
			if (property === 'implementation') {
				return implementation;
			}
			if (property === 'open') {
				return () => {
					buffer = '';
				};
			}
			if (property === 'write') {
				return (chunk: string) => {
					buffer += String(chunk);
				};
			}
			if (property === 'close') {
				return () => {
					currentDocument = parseDocument(buffer || initialHtml);
				};
			}

			const value = Reflect.get(currentDocument as object, property);
			return typeof value === 'function'
				? value.bind(currentDocument)
				: value;
		},
		has(_target, property) {
			return property === 'implementation'
				|| property === 'open'
				|| property === 'write'
				|| property === 'close'
				|| property in currentDocument;
		},
		set(_target, property, value) {
			if (property === 'implementation') {
				return true;
			}
			Reflect.set(currentDocument as object, property, value);
			return true;
		},
	}) as unknown as BufferedDocument;
}

class LinkedomDOMParser {
	parseFromString(html: string): Document {
		return parseDocument(html);
	}
}

export function ensureNodeDomShims(): void {
	if (typeof globalThis.window === 'undefined') {
		Object.assign(globalThis, { window: globalThis });
	}

	if (!globalThis.DOMParser) {
		globalThis.DOMParser = LinkedomDOMParser as typeof DOMParser;
	}

	if (!globalThis.window.DOMParser) {
		globalThis.window.DOMParser = LinkedomDOMParser as typeof DOMParser;
	}

	if (!globalThis.document) {
		globalThis.document = createBufferedDocument();
	} else {
		globalThis.document = enhanceDocument(globalThis.document);
	}

	globalThis.window.document = globalThis.document;
}
