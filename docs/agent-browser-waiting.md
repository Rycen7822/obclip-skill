# Agent Browser Waiting

`obclip` uses a three-layer wait model before extraction starts:

1. navigation to `domcontentloaded`
2. `document.readyState === "complete"` when available
3. content-root wait

Content-root wait behaves as follows:

- if `--wait-selector <css>` is provided, `obclip` waits for that selector and fails clearly if it never appears
- otherwise, `obclip` runs a lightweight best-effort auto-wait against a small built-in selector set
- after either path, `--settle-ms <ms>` still applies as an extra fixed delay

## Built-In Auto-Wait

Auto-wait is intentionally small and heuristic-based. It is not a site rules engine.

Current built-in candidate selectors:

- `main article`
- `[role="main"] article`
- `article`
- `[itemprop="articleBody"]`
- `[data-testid="primaryColumn"] article`
- `[data-testid="tweetText"]`

`obclip` only treats a candidate as ready when the matched element looks meaningful, for example:

- text content is not trivial
- or the element already contains content-bearing descendants such as `p`, `img`, `video`, `blockquote`, `pre`, `code`

If no candidate becomes meaningful quickly, `obclip` falls back to the normal extraction path instead of failing.

## When To Use `--wait-selector`

Prefer the built-in auto-wait first. Add `--wait-selector` when:

- the page renders a shell early but mounts the real content later
- a site has a stable content container that appears only when the page is truly ready
- the default auto-wait keeps extracting login prompts, skeletons, or incomplete bodies

Do not use `--wait-selector` as a substitute for login state. If the page needs authentication, fix browser state first with `--browser-profile`.

## Selector Choice Rules

Good selectors:

- target the final content container, not the page shell
- stay stable across refreshes
- are close to the content you want to clip

Bad selectors:

- navigation bars
- app roots like `#app` or `body`
- containers that appear before real content is mounted
- highly dynamic class names that change every deploy

Suggested selection order:

1. semantic containers such as `article`
2. product-level stable attributes such as `data-testid`
3. narrow content blocks under a known main container

## Recommended Agent Workflow

1. Start with no explicit selector.
2. If the page is slow, add `--settle-ms`.
3. If extraction is still incomplete, inspect the rendered DOM and choose a content-root selector.
4. Re-run with `--wait-selector`.
5. If the page still shows login walls or empty shells, switch to a persistent browser profile.

## Examples

```powershell
node .\dist\cli.cjs "https://example.com/post" --settle-ms 2000
node .\dist\cli.cjs "https://x.com/..." --browser-profile "D:\obclip-x-profile" --headful --wait-selector "article" --settle-ms 3000
node .\dist\cli.cjs "https://docs.example.com/page" --wait-selector "main article"
```
