# Template And Capability Boundaries

This document records what `obclip` currently preserves from upstream Obsidian Clipper behavior, what is adapted for CLI use, and what is intentionally not implemented.

## Baseline

The extraction baseline is upstream `src/content.ts` behavior, not upstream `src/api.ts::clip()`.

The fixed main path is:

`URL -> Playwright page -> live DOM extraction -> normalized ClipPayload -> template build -> stdout/file/Obsidian`

This means `obclip` is not a generic offline HTML renderer. It is a browser-driven clipper with a CLI wrapper.

## npm Package Boundary

The published package is a CLI distribution, not a general library contract.

Consumers should rely on:

- the `obclip` executable
- documented CLI flags
- the built-in default template shipped with the package

Consumers should not rely on:

- importing internal files from `src/`
- importing vendored internals from `vendor/`
- workspace-relative development paths that only exist in this repository

## Template Shape

`obclip` keeps the upstream `Template` interface:

- `id`
- `name`
- `behavior`
- `noteNameFormat`
- `path`
- `noteContentFormat`
- `properties`
- `triggers`
- `vault`
- `context`

Compatibility note:

- `context` is retained in the data model for upstream compatibility, but the current CLI does not consume it at runtime.

## Supported Template Compilation Features

The current CLI build path preserves the upstream parser/renderer/filter stack and supports:

- standard variables produced by vendored `buildVariables()`
- `if`
- `for`
- `set`
- filters from the vendored upstream filter set
- `schema:` access during template compilation
- `selector:` and `selectorHtml:` through the CLI adapter

Current selector behavior:

- selectors run against the cleaned `payload.fullHtml` snapshot
- selectors do not re-query the live browser page after extraction
- this keeps template evaluation tied to the same DOM snapshot used for the final clip payload

## Trigger Matching

Template selection supports:

- URL prefix triggers
- regex triggers in `/.../` form
- schema triggers in `schema:` form

Selection order is fixed:

1. first matching trigger
2. only triggerless template
3. explicit CLI error

There is no silent fallback to "the first template in the directory".

## Variable Boundaries

Current variable behavior that matters for users:

- `content` is generated from `payload.contentHtml` through `defuddle/full`
- `contentHtml` is the extracted article/body HTML
- `selection` is the browser selection text at extraction time, if any
- `selectionHtml` is the extracted selection HTML, if any
- `highlights` is always an empty string in the current CLI

Important distinction:

- upstream extraction returns article HTML
- upstream template variables expect markdown in `content`
- `obclip` resolves that mismatch inside `build-note.ts` by keeping `contentHtml` as the internal extraction field and generating markdown once during note build

## Explicit Downgrades

These behaviors are intentionally downgraded for CLI use:

- prompt/interpreter variables: disabled
- browser storage-backed settings: not used
- extension messaging for selectors: replaced with local DOM parsing of `fullHtml`

Current prompt/interpreter behavior:

- prompt-style variables compile as empty output
- there is no interactive prompt provider in the CLI
- this matches the intended "disabled interpreter" path rather than inventing CLI-only semantics

## Extraction Boundaries

Supported extraction behavior:

- Playwright Chromium only
- live DOM extraction
- shadow DOM flattening snapshot
- Defuddle parseAsync timeout fallback
- resource URL normalization for links, images, `srcset`, favicon, and lead image metadata
- schema.org and meta tag capture

Not supported:

- cookie import
- login-state injection
- manual wait selector options
- alternate browser engines
- public HTML-string input mode
- screenshots

## Save And Output Boundaries

The tool exposes three output paths:

- stdout
- `--output`
- `--open`

Important behavior differences:

- stdout always prints the full built note
- `--output` writes one markdown file and overwrites the target file path if file mode is used
- template `behavior` is only meaningful for the `--open` path through Obsidian
- `--output` does not implement append/prepend semantics

Obsidian open behavior:

- vendored upstream `openInObsidian()` is used
- Obsidian CLI is preferred when available
- `--uri` forces URI fallback
- `--silent` only affects the URI path in the current vendored upstream implementation

## What To Treat As Bugs vs Boundaries

Treat as a bug:

- template syntax drift from the vendored parser/renderer/filter behavior
- selector output that disagrees with the extracted `fullHtml` snapshot
- template directory auto-match picking a template without trigger rules that justify the choice
- resource URLs left relative in the normalized payload or cleaned HTML

Treat as a documented boundary:

- empty `highlights`
- empty `selection` when the page had no active selection
- prompt/interpreter output being disabled
- lack of browser extension UI behaviors
