import type { ExtractPageEvalOptions, RawClipPayload } from '../types/clip-payload.js';

export async function extractPageEval(
  options: ExtractPageEvalOptions
): Promise<RawClipPayload> {
  const Defuddle = (window as Window & {
    Defuddle?: new (
      document: Document,
      options?: { url?: string }
    ) => {
      parse: () => Record<string, unknown>;
      parseAsync?: () => Promise<Record<string, unknown>>;
    };
  }).Defuddle;

  if (typeof Defuddle !== 'function') {
    throw new Error('Defuddle browser bundle is not available in page context.');
  }

  function flattenShadowDom(doc: Document): void {
    doc.querySelectorAll('*').forEach((element) => {
      const host = element as Element & {
        shadowRoot?: ShadowRoot | null;
      };
      if (host.shadowRoot && host.shadowRoot.innerHTML) {
        element.setAttribute('data-defuddle-shadow', host.shadowRoot.innerHTML);
      }
    });
  }

  function getSelectedHtml(doc: Document): string {
    const selection = doc.defaultView?.getSelection() ?? window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return '';
    }

    const range = selection.getRangeAt(0);
    if (range.collapsed) {
      return '';
    }

    const clonedSelection = range.cloneContents();
    const container = doc.createElement('div');
    container.appendChild(clonedSelection);
    return container.innerHTML;
  }

  function absolutizeAttribute(element: Element, attributeName: 'src' | 'href' | 'srcset'): void {
    const value = element.getAttribute(attributeName);
    if (!value) {
      return;
    }

    if (attributeName === 'srcset') {
      const normalized = value
        .split(',')
        .map((entry) => {
          const [urlPart, descriptor] = entry.trim().split(/\s+/, 2);
          if (!urlPart) {
            return entry;
          }

          try {
            const absoluteUrl = new URL(urlPart, document.baseURI).href;
            return descriptor ? `${absoluteUrl} ${descriptor}` : absoluteUrl;
          } catch {
            return entry;
          }
        })
        .join(', ');
      element.setAttribute(attributeName, normalized);
      return;
    }

    if (
      value.startsWith('http')
      || value.startsWith('data:')
      || value.startsWith('#')
      || value.startsWith('//')
    ) {
      return;
    }

    try {
      const absoluteUrl = new URL(value, document.baseURI).href;
      element.setAttribute(attributeName, absoluteUrl);
    } catch {
      // Preserve the original value when URL construction fails.
    }
  }

  function absolutizeUrls(doc: Document): void {
    doc.querySelectorAll('[src], [href], [srcset]').forEach((element) => {
      if (element.hasAttribute('src')) {
        absolutizeAttribute(element, 'src');
      }
      if (element.hasAttribute('href')) {
        absolutizeAttribute(element, 'href');
      }
      if (element.hasAttribute('srcset')) {
        absolutizeAttribute(element, 'srcset');
      }
    });
  }

  function cleanDocumentHtml(doc: Document): string {
    const parser = new DOMParser();
    const snapshot = parser.parseFromString(doc.documentElement.outerHTML, 'text/html');

    snapshot.querySelectorAll('script, style').forEach((element) => {
      element.remove();
    });

    snapshot.querySelectorAll('*').forEach((element) => {
      element.removeAttribute('style');
    });

    absolutizeUrls(snapshot);
    return snapshot.documentElement.outerHTML;
  }

  function serializeMetaTags(doc: Document): RawClipPayload['metaTags'] {
    return Array.from(doc.querySelectorAll('meta')).map((meta) => ({
      name: meta.getAttribute('name'),
      property: meta.getAttribute('property'),
      content: meta.getAttribute('content'),
    }));
  }

  const shadowTimeout = new Promise<void>((resolve) => {
    window.setTimeout(resolve, options.shadowTimeoutMs);
  });
  await Promise.race([Promise.resolve().then(() => flattenShadowDom(document)), shadowTimeout]);

  const selectedHtml = getSelectedHtml(document);
  const defuddle = new Defuddle(document, { url: document.URL });
  const parseTimeout = new Promise<never>((_, reject) => {
    window.setTimeout(() => reject(new Error('parseAsync timeout')), options.parseTimeoutMs);
  });

  const defuddled =
    typeof defuddle.parseAsync === 'function'
      ? await Promise.race([defuddle.parseAsync(), parseTimeout]).catch(() => defuddle.parse())
      : defuddle.parse();

  const response = defuddled as Record<string, unknown>;

  return {
    url: document.URL,
    title:
      typeof response.title === 'string' && response.title.trim() !== ''
        ? response.title
        : document.title,
    author: typeof response.author === 'string' ? response.author : '',
    description: typeof response.description === 'string' ? response.description : '',
    domain: '',
    favicon: typeof response.favicon === 'string' ? response.favicon : '',
    image: typeof response.image === 'string' ? response.image : '',
    parseTime: typeof response.parseTime === 'number' ? response.parseTime : 0,
    published: typeof response.published === 'string' ? response.published : '',
    site: typeof response.site === 'string' ? response.site : '',
    wordCount: typeof response.wordCount === 'number' ? response.wordCount : 0,
    language:
      typeof response.language === 'string' && response.language.trim() !== ''
        ? response.language
        : document.documentElement.lang || '',
    content: typeof response.content === 'string' ? response.content : '',
    selectedHtml,
    extractedContent:
      response.variables && typeof response.variables === 'object'
        ? Object.fromEntries(
            Object.entries(response.variables as Record<string, unknown>).map(([key, value]) => [
              key,
              typeof value === 'string' ? value : String(value ?? ''),
            ])
          )
        : {},
    schemaOrgData: response.schemaOrgData ?? null,
    fullHtml: cleanDocumentHtml(document),
    highlights: [],
    metaTags:
      Array.isArray(response.metaTags) && response.metaTags.length > 0
        ? (response.metaTags as RawClipPayload['metaTags'])
        : serializeMetaTags(document),
  };
}
