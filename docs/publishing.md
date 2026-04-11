# npm Packaging And Publishing

This document covers how `obclip` is packaged for npm, what gets shipped, and how to publish a new release.

## Package Contract

The published npm package is expected to provide:

- the package name `@harris7/obclip`
- the `obclip` executable through the package `bin` entry
- a bundled runtime under `dist/`
- the built-in default template under `src/templates/`
- README files and distribution docs for install and runtime guidance

The package is intentionally CLI-first. Consumers should not import internal source modules as a library API.

## Install Paths For Users

Global install:

```bash
npm install -g @harris7/obclip
obclip --help
```

One-off execution without a global install:

```bash
npx @harris7/obclip --help
npx @harris7/obclip https://example.com
```

Project-local install:

```bash
npm install @harris7/obclip
npx @harris7/obclip https://example.com
```

## Browser Runtime Note

Default runtime uses Playwright Chromium. After install, users may need:

```bash
npx playwright install chromium
```

If a user always runs with `--browser-executable`, they can skip that step and point `obclip` at an existing Chromium-family browser.

## Release Checklist

1. Verify package metadata in `package.json`.
2. Verify publish authentication:
   - your npm account has 2FA enabled, or
   - you are using a granular access token with `bypass 2FA` enabled
3. Run the release validation:
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
4. Verify package contents:
   - `npm pack --dry-run`
5. Smoke test the packed artifact if needed:
   - `npm pack`
   - `npm install -g .\obclip-<version>.tgz`
   - `obclip --help`
6. Publish:
   - `npm login`
   - `npm publish --access public`

## npm Authentication Requirement

npm currently requires one of the following for creating and publishing packages:

- two-factor authentication enabled on the account
- a granular access token with `bypass 2FA` enabled

For interactive local publishing, enabling 2FA on the npm account is the simplest path.

## What The Package Should Include

At minimum, the packed artifact should include:

- `dist/cli.cjs`
- `src/templates/default.json`
- `README.md`
- `README.zh-CN.md`
- `LICENSE`
- `docs/`

Do not publish:

- `node_modules/`
- temporary smoke output directories
- local JSON helper files used during development
- unrelated workspace files outside the CLI package

## Failure Modes To Check Before Publish

Check these before shipping:

- `obclip --help` resolves correctly from the packed tarball
- the package does not rely on workspace-relative paths outside the npm package root
- built-in templates still resolve correctly from the packed artifact
- README install examples match the current CLI flags
