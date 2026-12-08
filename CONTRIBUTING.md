# Contributing to QuantDinger Mobile

Use Node.js 22.13 or newer and the pnpm version declared in `package.json`.
Install dependencies with `pnpm install --frozen-lockfile`. Keep `pnpm-lock.yaml`
as the only committed dependency lockfile; avoid incidental dependency upgrades.

## Validation

Before submitting a change, run:

```bash
pnpm test:i18n
pnpm test:unit
pnpm build
git diff --check
```

The unit-test runner discovers test files without relying on shell glob expansion,
so the same command works in PowerShell and Unix shells. Tests must use fixtures
and mocks, not production accounts, orders, payments, or credentials.

## Localization

- Put interface text and predefined user prompts in `src/locales/`.
- Maintain English, Simplified Chinese, Traditional Chinese, Japanese and Korean.
- Register new bundles in `src/locales/messages.js`. This shared catalog is used
  by both the app and the localization tests; browser initialization stays in
  `src/locales/index.js`.
- Keep keys and interpolation parameters consistent across languages. Do not
  add fallback Chinese or English prose to Vue components.
- Check long translations on a narrow screen. Keep technical identifiers,
  symbols and API field names intact when they are displayed as data.

## Repository hygiene

- Keep changes focused and preserve other contributors' work in progress.
- Use English source comments when an explanation is necessary.
- Keep screenshots, logs, audit output and one-off scripts in system temporary
  storage. Do not commit caches, `dist/`, dependency folders or release archives.
- Do not commit local environment files, private keys, signing credentials,
  access tokens or production data.
- Preserve licenses and attribution with third-party assets. Public PWA assets,
  bundled Vue assets and native app resources may serve different build targets;
  check their consumers before removing apparent duplicates.
- Run Capacitor synchronization only when a change requires native assets or
  configuration updates. Do not include generated native build output in a UI PR.
- Inspect `git status --short` and the diff before submission. Do not use a broad
  clean or reset to remove unrelated untracked files or edits.
