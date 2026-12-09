# Testing guide

How tests are laid out, how they mock, and what they do not cover. The root
`CLAUDE.md` points here; it is not loaded automatically.

## Running tests

Build first. The SDK workspaces resolve `skyflow-common` through
`common/lib/`, which `npm run build` produces.

| Command | Scope |
|---|---|
| `npm test` | All three workspaces (about 1,250 tests, about 30 seconds) |
| `npm test --workspace flowvault` | One workspace |
| `npm test --workspace flowvault -- test/controller/query.test.ts` | One file; the path is relative to the workspace |
| `npm test --workspace skyvault -- -t "insert"` | Tests whose name matches a pattern |

After changing `common/src/`, run `npm run build` again before testing
`skyvault` or `flowvault`. They test against the compiled `common/lib/`, not
the source.

## Where a test goes

### `skyvault` (`.js`, babel-jest)

| Source under `skyvault/src/` | Test file under `skyvault/test/` |
|---|---|
| `vault/controller/vault/` | `vault/controller/vault.test.js` |
| `vault/controller/connections/` | `vault/controller/connection.test.js` |
| `vault/controller/detect/` | `vault/controller/detect.test.js` |
| `utils/validations/` | `utils/validations.test.js` |
| `vault/client/` | `vault/client/client.test.js` |
| `vault/skyflow/` | `vault/skyflow/skyflow.test.js` |
| Deprecated behaviour that must keep working | `vault/controller/deprecated-*.test.js`, `vault/model/deprecated.test.js` |

`vault.test.js` (about 3,100 lines) and `validations.test.js` (about 4,100
lines) hold one `describe` block per operation. Add cases to the existing
block for that operation; do not start a new file for the same controller.

`utils/validations.test.js` also covers the config and credential validators
that live in `common/src/validations/`. `common` has no validation test of its
own.

### `flowvault` (`.ts`, ts-jest with `tsconfig.test.json`)

| Source under `flowvault/src/` | Test file under `flowvault/test/` |
|---|---|
| `controller/vault/`, one operation | `controller/<operation>.test.ts` |
| `controller/detect/` | `controller/detect.test.ts` |
| `validations/` | `validations/validations.test.ts` |
| `model/` | `model/{requests,responses,options}.test.ts` |
| `client/` | `client/client.test.ts` |
| `skyflow/` | `skyflow/skyflow.test.ts` |
| Public surface, end to end with stubs | `smoke.test.ts` |

A new operation gets its own `controller/<operation>.test.ts`.

### `common` (`.js`, babel-jest)

Tests mirror the source folder: `common/test/{detect,error,service-account,utils}/`.

## Mocking

No test calls a live Skyflow API. Every test stubs the generated client.

**`skyvault`** mocks at module level:

```javascript
jest.mock('skyflow-common', () => {
    const actual = jest.requireActual('skyflow-common');
    return {
        ...actual,
        printLog: jest.fn(),
        getBearerToken: jest.fn().mockResolvedValue('your-bearer-token'),
    };
});

jest.mock('../../../src/utils/validations', () => ({
    validateInsertRequest: jest.fn(),
}));
```

Controller tests mock the validators, so validation logic is only exercised in
`utils/validations.test.js`. A new validator needs cases in both files: the
rules in the validations file, the call in the controller file.

**`flowvault`** builds a fake client from `flowvault/test/helpers.ts`:

| Helper | Use |
|---|---|
| `makeFakeClient({ records: { insertRecords } })` | Fake `VaultClient` exposing only the resource clients you pass |
| `resourceMethod(data)` | Stub of a generated method that resolves `{ data, rawResponse }` |
| `rejectingMethod(err)` | Stub of a generated method that rejects |
| `rawResponse`, `rawResponseNoId`, `rawResponseNoHeaders` | Response stubs with and without `x-request-id` |
| `makeJwt(secondsFromNow)` | Unsigned JWT with a chosen expiry |
| `silenceConsole()` | Suppress SDK log output in a test file |

## Fixtures

- `common/test/demo-credentials/` and `skyvault/test/demo-credentials/`: fake
  service-account JSON files, valid and deliberately broken. They hold no real
  keys. Do not replace them with real credentials.
- `skyvault/test/mockData/`: sample files for upload and Detect tests.

## Coverage

- No threshold is enforced in Jest or `codecov.yml`. Coverage is uploaded to
  Codecov on pushes to `main`.
- `skyvault` and `flowvault` report coverage on every run; both are near 99%
  of lines. `common` has coverage collection off.
- Excluded: generated clients, and in `skyvault` the `model/` classes.
- Cover each new code path you add, including the error branches.

## What tests do not cover

- **Samples**: `skyvault/samples/` and `flowvault/samples/` are not compiled or
  run by CI. They install the published package from npm, not the workspace,
  so they cannot exercise unreleased changes. Keep them in step with the API by
  hand.
- **Live APIs**: there is no end-to-end suite and no vault credentials in the
  repo. Testing against a real vault is done by a person, outside this repo.
- **Other runtimes**: CI runs Node.js 20 only. Deno, Bun, and Cloudflare
  Workers are listed as supported but have no tests or samples here.
- **Lint**: ESLint ignores `test/`, `samples/`, and `scripts/`.
