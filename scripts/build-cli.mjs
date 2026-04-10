import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const defuddleDir = path.join(root, 'node_modules/defuddle/dist');

// Keep the DOMParser shim aligned with the upstream CLI build so later
// vendored template/build logic can run in Node without surprise globals.
const polyfillBanner = `
#!/usr/bin/env node
;(function() {
  var linkedom = require("linkedom");
  var _parseHTML = linkedom.parseHTML;
  var DEFAULT_HTML = "<!DOCTYPE html><html><head></head><body></body></html>";

  function enhanceDocument(doc) {
    if (doc && !doc.implementation) {
      Object.defineProperty(doc, "implementation", {
        configurable: true,
        value: {
          createHTMLDocument: function() {
            return createBufferedDocument(DEFAULT_HTML);
          }
        },
        writable: true
      });
    }
    return doc;
  }

  function createBufferedDocument(initialHtml) {
    var startingHtml = initialHtml || DEFAULT_HTML;
    var currentDocument = enhanceDocument(_parseHTML(startingHtml).document);
    var buffer = "";
    var implementation = {
      createHTMLDocument: function() {
        return createBufferedDocument(DEFAULT_HTML);
      }
    };

    return new Proxy({}, {
      get: function(_target, property) {
        if (property === "implementation") return implementation;
        if (property === "open") return function() { buffer = ""; };
        if (property === "write") return function(chunk) { buffer += String(chunk); };
        if (property === "close") {
          return function() {
            currentDocument = enhanceDocument(_parseHTML(buffer || startingHtml).document);
          };
        }

        var value = Reflect.get(currentDocument, property);
        return typeof value === "function" ? value.bind(currentDocument) : value;
      },
      has: function(_target, property) {
        return property === "implementation"
          || property === "open"
          || property === "write"
          || property === "close"
          || property in currentDocument;
      },
      set: function(_target, property, value) {
        if (property === "implementation") return true;
        Reflect.set(currentDocument, property, value);
        return true;
      }
    });
  }

  var LP = function() {};
  LP.prototype.parseFromString = function(html) {
    return enhanceDocument(_parseHTML(html).document);
  };

  if (typeof globalThis.window === "undefined") globalThis.window = globalThis;
  if (!globalThis.DOMParser) globalThis.DOMParser = LP;
  if (!globalThis.window.DOMParser) globalThis.window.DOMParser = LP;
  if (typeof globalThis.document === "undefined") {
    globalThis.document = createBufferedDocument(DEFAULT_HTML);
  } else {
    globalThis.document = enhanceDocument(globalThis.document);
  }
  globalThis.window.document = globalThis.document;
})();
`.trim();

await esbuild.build({
  entryPoints: [path.join(root, 'src/cli.ts')],
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'cjs',
  outfile: path.join(root, 'dist/cli.cjs'),
  sourcemap: true,
  banner: {
    js: polyfillBanner
  },
  external: [
    'linkedom',
    'playwright'
  ],
  alias: {
    'defuddle/full': path.join(defuddleDir, 'index.full.js'),
    defuddle: path.join(defuddleDir, 'index.js')
  },
  logLevel: 'info'
});

console.log('CLI built successfully -> dist/cli.cjs');
