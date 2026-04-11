# Vendor Maintenance

This repository intentionally vendors upstream Obsidian Clipper internals instead of importing them from `obsidian-clipper-main` at runtime.

That constraint is not optional. `obclip` must remain buildable and runnable as a standalone CLI.

## Why Vendor Exists

Upstream only exports a narrow public surface. The logic this CLI depends on lives in internal files such as:

- template types
- shared variable and frontmatter helpers
- parser, tokenizer, renderer, resolver
- filters
- CLI save helpers

Importing those files directly from `obsidian-clipper-main` would create a fragile runtime dependency on a sibling source tree and on non-public module paths. The current design avoids that.

## Current Ownership Split

### Near-Upstream Vendor

These files should stay as close to upstream as possible:

- `vendor/obsidian-clipper/types/*`
- `vendor/obsidian-clipper/utils/shared.ts`
- `vendor/obsidian-clipper/utils/string-utils.ts`
- `vendor/obsidian-clipper/utils/cli-utils.ts`
- `vendor/obsidian-clipper/utils/parser.ts`
- `vendor/obsidian-clipper/utils/parser-utils.ts`
- `vendor/obsidian-clipper/utils/tokenizer.ts`
- `vendor/obsidian-clipper/utils/renderer.ts`
- `vendor/obsidian-clipper/utils/resolver.ts`
- `vendor/obsidian-clipper/utils/filters/**`
- `vendor/obsidian-clipper/utils/variables/simple.ts`
- `vendor/obsidian-clipper/utils/variables/schema.ts`

### Thin CLI Adaptation Layer

These files are local ownership and are expected to diverge because they adapt upstream behavior into a standalone CLI:

- `src/browser/open-page.ts`
- `src/browser/extract-page.ts`
- `src/browser/extract-page-eval.ts`
- `src/browser/normalize-html.ts`
- `src/builder/template-compiler-cli.ts`
- `src/builder/match-template.ts`
- `src/builder/resolve-template.ts`
- `src/builder/build-note.ts`
- `src/builder/save-note.ts`
- `src/utils/node-dom-shim.ts`

## Annotation Rules

Every vendored file must keep a header with:

- upstream repository/source path
- vendor date
- patch summary

If a vendor file needs a local patch:

- update the `Patch:` line to describe the real change
- keep the upstream path intact
- avoid mixing unrelated refactors into the same edit

Do not silently rewrite vendored logic into an untraceable local variant.

## Upgrade Workflow

When upstream changes, use this workflow:

1. Identify the upstream files that changed and decide whether the change matters to CLI extraction, template behavior, or Obsidian save flows.
2. Classify each change as one of:
   - near-upstream vendor sync
   - thin CLI adaptation follow-up
   - intentionally not adopted
3. Sync near-upstream vendor files first, preserving vendor headers.
4. Reconcile local adaptation files only where the upstream change crosses the CLI boundary.
5. Update documentation if the supported boundary changes.
6. Re-run validation before considering the sync complete.

## What Not To Sync Blindly

Do not blindly vendor or re-implement:

- popup, side panel, or settings UI
- browser storage utilities
- background/event wiring
- highlighter state management
- prompt providers
- browser-specific extension messaging wrappers

Those modules are extension runtime concerns, not CLI concerns.

## Validation After Vendor Changes

At minimum, run:

```bash
npm run typecheck
npm test
npm run build
```

If the change touches extraction or save behavior, also run one manual smoke command such as:

```bash
node dist/cli.cjs https://example.com
node dist/cli.cjs https://example.com --output .\tmp\
```

Before publishing to npm, also verify the packed artifact:

```bash
npm pack --dry-run
```

If the change touches Obsidian open behavior, verify both cases:

- Obsidian CLI available
- URI fallback forced with `--uri`

## Decision Rule

If an upstream change forces a choice between preserving exact extension internals and keeping the CLI main path coherent, the CLI contract wins:

`URL -> live DOM extraction -> template build -> stdout/file/Obsidian`

Do not accept upstream code that pulls the CLI back toward a sibling-source dependency or an offline HTML-only main path.
