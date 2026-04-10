import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { extractPage, extractPageFromUrl } from '../../src/browser/extract-page.js';
import { openPage } from '../../src/browser/open-page.js';

const ARTICLE_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Stage 3 Article</title>
    <meta name="description" content="Integration test article for obclip stage 3.">
    <meta name="author" content="Codex Integration">
    <meta property="og:image" content="/assets/hero.jpg">
    <link rel="icon" href="/favicon.ico">
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": "Stage 3 Article",
        "author": {
          "@type": "Person",
          "name": "Codex Integration"
        }
      }
    </script>
    <style>
      body { background: pink; }
      .remove-me { color: red; }
    </style>
    <script>
      document.addEventListener('DOMContentLoaded', () => {
        const host = document.getElementById('shadow-host');
        if (!host || host.shadowRoot) {
          return;
        }
        const shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML = '<section><p>Shadow article text lives here.</p></section>';
      });
    </script>
  </head>
  <body style="background: pink">
    <header class="remove-me">Navigation that should not dominate extraction.</header>
    <main>
      <article>
        <h1>Stage 3 Article</h1>
        <p id="lead" style="font-weight: bold">
          Lead paragraph with a <a href="/relative/path">relative link</a> and enough
          context to make extraction deterministic.
        </p>
        <p>
          This fixture adds a second paragraph with more text so Defuddle has a stable
          article-like structure to work with during extraction and cleanup.
        </p>
        <p>
          A third paragraph keeps the page realistic, includes additional words for the
          article score, and references the same page assets from different elements.
        </p>
        <img
          id="hero"
          alt="Hero"
          src="/assets/hero.jpg"
          srcset="/assets/hero-small.jpg 320w, /assets/hero-large.jpg 1200w"
        >
        <div id="shadow-host"></div>
      </article>
    </main>
  </body>
</html>`;

let server: ReturnType<typeof createServer>;
let baseUrl = '';

function handleRequest(request: IncomingMessage, response: ServerResponse): void {
  if (request.url === '/article') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(ARTICLE_HTML);
    return;
  }

  if (request.url === '/favicon.ico') {
    response.writeHead(200, { 'content-type': 'image/x-icon' });
    response.end('ico');
    return;
  }

  if (
    request.url === '/assets/hero.jpg'
    || request.url === '/assets/hero-small.jpg'
    || request.url === '/assets/hero-large.jpg'
  ) {
    response.writeHead(200, { 'content-type': 'image/jpeg' });
    response.end('jpg');
    return;
  }

  if (request.url === '/relative/path') {
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('relative link target');
    return;
  }

  response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  response.end('not found');
}

beforeAll(async () => {
  server = createServer(handleRequest);
  await new Promise<void>((resolve, reject) => {
    server.listen(0, '127.0.0.1', (error?: Error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });

  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
});

describe('browser extraction', () => {
  test('extracts and normalizes live DOM payload', async () => {
    const payload = await extractPageFromUrl(`${baseUrl}/article`);

    expect(payload.url).toBe(`${baseUrl}/article`);
    expect(payload.title).toBe('Stage 3 Article');
    expect(payload.domain).toBe('127.0.0.1');
    expect(payload.description).toBe('Integration test article for obclip stage 3.');
    expect(payload.favicon).toBe(`${baseUrl}/favicon.ico`);
    expect(payload.image).toBe(`${baseUrl}/assets/hero.jpg`);
    expect(payload.contentHtml).toContain('Lead paragraph with a');
    expect(payload.fullHtml).not.toContain('<script');
    expect(payload.fullHtml).not.toContain('<style');
    expect(payload.fullHtml).not.toContain('style=');
    expect(payload.fullHtml).toContain(`${baseUrl}/relative/path`);
    expect(payload.fullHtml).toContain(`${baseUrl}/assets/hero.jpg`);
    expect(payload.fullHtml).toContain(`${baseUrl}/assets/hero-small.jpg 320w`);
    expect(payload.fullHtml).toContain('data-defuddle-shadow=');
    expect(payload.selectedHtml).toBe('');
    expect(payload.highlights).toBe('');
    expect(JSON.stringify(payload.schemaOrgData)).toContain('Article');
    expect(JSON.stringify(payload.schemaOrgData)).toContain('Codex Integration');
    expect(payload.metaTags.some((tag) => tag.name === 'description')).toBe(true);
    expect(payload.metaTags.some((tag) => tag.property === 'og:image')).toBe(true);
    expect(payload.wordCount).toBeGreaterThan(0);
  });

  test('captures selection html when a live selection exists', async () => {
    const session = await openPage(`${baseUrl}/article`);

    try {
      await session.page.evaluate(() => {
        const lead = document.getElementById('lead');
        if (!lead) {
          throw new Error('Missing lead element for selection test.');
        }

        const range = document.createRange();
        range.selectNodeContents(lead);

        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      });

      const payload = await extractPage(session.page);
      expect(payload.selectedHtml).toContain('Lead paragraph with a');
      expect(payload.selectedHtml).toContain('relative link');
      expect(payload.highlights).toBe('');
    } finally {
      await session.close();
    }
  });
});
