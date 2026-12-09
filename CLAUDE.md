# Skyflow Node SDK

## Purpose

TypeScript client SDKs for Skyflow's data privacy vault, for Node.js, Deno, Bun,
and Cloudflare Workers. One repo publishes two npm packages:

- `skyflow-node` (2.x): Vault data plane, Connections, Detect.
- `skyflow-flowvault-node` (1.x): FlowVault (v2 contract) data plane, Detect.

Not responsible for: the Skyflow backend APIs, the OpenAPI specs, the Fern
generator config, the browser SDK (`skyflow-js`), or other language SDKs.

Owner: Skyflow SDK team. Source: `github.com/skyflowapi/skyflow-node`.

## Tech stack

- TypeScript 5.7 (`strict`, target ES6, CommonJS)
- Node.js: develop and test on 20.x, the only version CI runs. No `engines`
  field is set; the README states 12.22.12 as the install minimum.
- npm workspaces with TypeScript project references
- Jest 29 (babel in `common` and `skyvault`, ts-jest in `flowvault`)
- tsup (publish bundle), API Extractor (public API contract snapshots)
- ESLint 9, Prettier 3, cspell, gitleaks
- No data stores or deployed infra. Artifacts go to npm (public) and JFrog
  (internal `-dev.<sha>` builds).

## Workspaces

| Dir | npm package | Role |
|---|---|---|
| `common/` | `skyflow-common` (private, never published) | Errors, logging, config and credential types, generic validators, service-account auth, shared Detect V2, `BaseSkyflow` |
| `skyvault/` | `skyflow-node` | Vault, Connections, and Detect SDK |
| `flowvault/` | `skyflow-flowvault-node` | FlowVault SDK (no Connections) |

- Dependency direction: `skyvault -> common <- flowvault`. A layer never imports
  the other layer. `common` imports neither.
- Layers import shared code as `from 'skyflow-common'` and re-export its public
  surface from their own `src/index.ts`. Consumers never import
  `skyflow-common`; tsup inlines it into each published `dist/`.
- Mark non-public symbols `/** @internal */`; `stripInternal` removes them from
  the published `.d.ts`.
- Full design and rationale: `docs/sdk-split-plan.md`.

## Commands

Run from the repo root unless noted.

| Command | What it does |
|---|---|
| `npm ci --ignore-scripts` | Install (what CI uses) |
| `npm run build` | `tsc -b` for all workspaces, output to `<workspace>/lib/` |
| `npm test` | Jest in every workspace (coverage on for the two SDKs) |
| `npm test --workspace skyvault` | Jest for one workspace |
| `npm test --workspace flowvault -- test/controller/query.test.ts` | One test file; path is relative to the workspace |
| `npm run lint` | ESLint only, `--max-warnings 0` (the CI gate) |
| `npx eslint --fix <files>` | Auto-fix lint in the files you changed |
| `npm run prepare` | Install the pre-commit hook (once per clone) |
| `npm run build:dist` | tsup publish bundle for both SDKs, output to `dist/` |
| `npm run contract-snapshot-verify` | Fail if the public API differs from `api-report/` (CI gate) |
| `npm run contract-snapshot` | Regenerate `api-report/` after an intended API change |
| `scripts/bump_version.sh <product> <version> [sha]` | Bump one package; product is `skyflow-node` or `skyflow-flowvault-node` |

Clean checkout: install, then build, then test. The SDK workspaces resolve
`skyflow-common` through `common/lib/`, so rebuild after any change in
`common/src/` before testing `skyvault` or `flowvault`.

`npm run spellcheck` exists but is not a CI gate and is not clean (thousands of
existing findings). Do not try to fix them; add a new domain word to
`.cspell.json` only if asked.

Do not run `npm run lint-fix` or `prettier --write` across the repo. Prettier
is not a CI gate and the code is not Prettier-formatted: about 580 files fail
`npm run prettier`, generated code included, so a repo-wide run rewrites all of
them.

## Architecture

Each SDK layer has the same shape:

- **Facade**: `Skyflow` extends `BaseSkyflow` (`common/src/skyflow/base.ts`),
  which owns the vault-client registry, common credentials, and log level.
  `client.vault(id)`, `.detect(id)`, `.connection(id)`; no ID means the first
  configured entry.
- **Client**: `VaultClient` handles auth, token refresh, and wiring to the
  generated REST clients.
- **Controllers**: business logic per surface. Detect controllers extend
  `BaseDetectController` in `common/src/detect/controller/`.
- **Models**: `Request`, `Options`, and `Response` classes extending the
  `Base*` classes in `common/src/base/`.

| What | `skyvault` | `flowvault` |
|---|---|---|
| Public exports | `skyvault/src/index.ts` | `flowvault/src/index.ts` |
| Facade | `skyvault/src/vault/skyflow/` | `flowvault/src/skyflow/` |
| Client | `skyvault/src/vault/client/` | `flowvault/src/client/` |
| Controllers | `skyvault/src/vault/controller/{vault,detect,connections,audit,binlookup}/` | `flowvault/src/controller/{vault,detect}/` |
| Models | `skyvault/src/vault/model/{request,options,response}/` | `flowvault/src/model/{request,options,response}/<operation>/` |
| Request validators | `skyvault/src/utils/validations/` | `flowvault/src/validations/` |
| Types | `skyvault/src/vault/types/` | `flowvault/src/types/` |
| Generated client | `skyvault/src/ _generated_/` | `flowvault/_generated_/rest/src/` |
| Samples | `skyvault/samples/` | `flowvault/samples/` |

Shared code in `common/src/`:

| Path | Contents |
|---|---|
| `error/` | `SkyflowError`, `codes/`, `messages/` |
| `utils/` | `LogLevel`, `MessageType`, `printLog`, constants; `logs/` strings; `jwt-utils/` |
| `config/{credentials,vault,connection}/` | `Credentials`, `VaultConfig`, `ConnectionConfig` |
| `validations/` | `validateSkyflowConfig`, `validateVaultConfig`, `validateConnectionConfig`, `validateSkyflowCredentials` |
| `service-account/` | Bearer token and signed data token generation |
| `detect/` | Detect V2 models, validation, controller base |
| `identity.ts` | SDK name and version reported in telemetry and error text |
| `_generated_/` | Generated auth and Detect V2 clients |

## Conventions

- **Generated code**: never hand-edit `common/src/_generated_/`,
  `skyvault/src/ _generated_/`, or `flowvault/_generated_/`. They are Fern
  output; a gap there is a regeneration request, not a patch. The leading space
  in `skyvault/src/ _generated_` is real and wired into jest, eslint, cspell,
  and gitleaks patterns. Do not rename it.
- **API shape**: every operation takes a `Request` object and an optional
  `Options` object, and returns a readonly `Response`. Set options through
  setters, never by property assignment.
- **Errors**: throw `SkyflowError` with a code from `common/src/error/codes/`.
  Message text lives in `common/src/error/messages/`. Always propagate errors
  to the caller. Details sit under `error.error` in camelCase: `httpCode`,
  `httpStatus`, `grpcCode`, `requestId`, `details`. The snake_case aliases
  (`http_code`, `request_ID`, ...) are deprecated and log a warning; do not use
  them in new code, samples, or docs.
- **Adding an error**: add the text as a getter in
  `common/src/error/messages/` (prefix with `errorPrefix()`, placeholders are
  `%s1`, `%s2`), add the code in `common/src/error/codes/` with its `httpCode`,
  and add a matching `errorLogs` string in `common/src/utils/logs/`. Names are
  `UPPER_SNAKE_CASE`. Both SDKs share these files; reuse an existing code
  before adding one.
- **Logging**: `printLog(message, MessageType.LOG, this.logLevel)`. Take
  strings from `common/src/utils/logs/` and fill them with
  `parameterizedString`; no inline literals. Default level is `LogLevel.ERROR`.
- **Validation**: validate at method entry, before any network call. Config and
  credential validators go in `common`; per-request validators go in the layer.
- **Lint rules** (ESLint fails the PR on any warning): no bracket access with
  a string literal (`obj['key']`, use `obj.key`); no comparison against a
  string literal other than a `typeof` name, so use a constant; camelCase
  identifiers. Constants (`TYPES`, `HTTP_HEADER`, `CONTENT_TYPE`,
  `HTTP_STATUS_CODE`, `SDK`, ...) are in `common/src/utils/index.ts`. ESLint
  ignores `test/`, `samples/`, `scripts/`, and generated code.
- **Dependencies**: pin exact versions, no `^` or `~`. `common` is inlined at
  publish, so a runtime dependency added to `common/package.json` must be
  added with the same version to `skyvault` and `flowvault`. `.npmrc` sets
  `min-release-age=14`: a version published in the last 14 days will not
  install.
- **Backward compatibility**: `skyflow-node` 2.x must stay compatible. To
  replace a public method or property, keep the old one working, mark it
  `/** @deprecated Use X instead. Will be removed in v3. */`, log a
  `warnLogs.DEPRECATED_*` message when it is used, and add a test under
  `skyvault/test/vault/**/deprecated*.test.js`. Removing or renaming public
  API is a product decision, not a refactor: do it only when the task says
  so. The `contract-tests` job posts the API diff on every PR.
- **Credentials**: five types, namely `{ token }`, `{ apiKey }`, `{ path }`,
  `{ credentialsString }`, or the `SKYFLOW_CREDENTIALS` environment variable
  when none is given. Vault-level or connection-level credentials override
  `skyflowCredentials`.
- **Token expiry**: the SDK regenerates expired bearer tokens. A token can
  still expire between validation and the API call; the fix is to retry.
- **Tests**: `skyvault` and `common` tests are `test/**/*.test.js`; `flowvault`
  tests are `test/**/*.test.ts`. All tests stub the generated client; none
  call a live API, and there are no vault credentials in the repo. Read
  `docs/testing.md` before writing tests: it maps each source folder to its
  test file and shows the mocking pattern for each workspace.
- **Runtimes**: only Node.js is tested. Deno, Bun, and Cloudflare Workers are
  supported targets with no tests here, so keep Node-only APIs (`fs`, `path`)
  out of shared code paths, or document the limit as Detect output writing
  does.
- **Public API changes**: run `npm run contract-snapshot` and commit the
  `api-report/` diff, or `contract-tests` fails the PR.
- **Versions**: change them only through `scripts/bump_version.sh`, which keeps
  `package.json` and `src/version.ts` in sync.
- **Secrets**: `.githooks/pre-commit` runs gitleaks with `Rule/gitleaks.toml`.
  It is not installed automatically, because `.npmrc` sets
  `ignore-scripts=true`; run `npm run prepare` once per clone. Without a local
  `gitleaks` binary the hook skips the scan and only the `Gitleaks` CI job
  catches leaks. Do not bypass the hook with `--no-verify`. Fix a false
  positive with an allowlist entry in `Rule/gitleaks.toml`.
- **File APIs**: file upload and Detect file operations need the `File`
  global, so Node.js 20+.
- **Style**: PascalCase classes, camelCase functions and variables, JSDoc on
  public APIs. Indentation and quotes are not uniform: `common` and `skyvault`
  are mostly 4-space, `flowvault` is mostly 2-space. Match the file you are
  editing and do not reformat lines you did not change.

## Adding a feature

1. Add constants, log strings, error codes, and messages in `common/src/`.
2. Add `Request`, `Options`, and `Response` classes in the layer's `model/`.
3. Add the validator in the layer's validations file.
4. Add the controller method and export the new classes from `src/index.ts`.
5. Add tests in the layer's `test/`.
6. Add a sample in the layer's `samples/` and update the docs listed in
   `docs/documentation-standards.md`. Samples install the published package
   and are not compiled by CI, so check them against the new API by hand.
7. Run `npm run contract-snapshot` and commit `api-report/`.
8. Repeat steps 2 to 7 in the other layer if the feature applies to both.

## Before you finish

Run these from the root; all four are CI gates and must pass:

1. `npm run build`
2. `npm run lint`
3. `npm test`
4. `npm run contract-snapshot-verify` (after `contract-snapshot` if the public
   API changed on purpose)

Then check that no generated file changed, that the diff has no reformatting
of untouched lines, and that every commit message carries a JIRA ID.

## Cross-repo dependencies

- **Upstream**: Skyflow Vault, Detect, Connections, and auth REST APIs. The
  generated clients come from Skyflow's OpenAPI specs through Fern, which runs
  outside this repo.
- **Downstream**: applications that install the npm packages. Internal services
  consume `-dev.<sha>` builds from JFrog.
- **Sibling SDKs**: the Java and Python SDKs use the same
  `common` / `skyvault` / `flowvault` split and are the reference for the
  cross-language FlowVault contract.

## PR and release norms

- Branch names: `SK-<id>-short-description`.
- Every commit message must contain a JIRA ID (`SK-1234 ...`). The
  `check-commit-message` CI job rejects the PR otherwise.
- PRs target `main`, `release/*`, `skyvault-release/*`, or `flowvault-release/*`.
- Fill in Why, Goal, and Testing from
  `.github/workflows/pull_request_template.md`.
- PR gates: ESLint, build, tests, contract snapshot, gitleaks, Semgrep, CodeQL.
- Recent PRs are squash-merged with the PR number appended to the title.
- Releases are tag-driven:

| Tag or branch | Publishes |
|---|---|
| `x.y.z` | `skyflow-node` to npm |
| `x.y.z-beta.n` | `skyflow-node@beta` |
| `flowvault/x.y.z` | `skyflow-flowvault-node` to npm |
| `flowvault/x.y.z-beta.n` | `skyflow-flowvault-node@beta` |
| push to `release/*`, `skyvault-release/*`, `flowvault-release/*` | Internal `-dev.<sha>` build to JFrog |

Never run `npm publish` or push a release tag by hand.

## Documentation

Read `docs/documentation-standards.md` before editing any `README.md`, sample,
or file under `docs/`. It lists which document to update for which change and
the writing rules. Do not edit `CHANGELOG.md`; release notes live on the GitHub
release.
