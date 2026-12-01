# Skyflow Management TypeScript Library

[![fern shield](https://img.shields.io/badge/%F0%9F%8C%BF-Built%20with%20Fern-brightgreen)](https://buildwithfern.com)

The Skyflow management library provides typed access to the Skyflow **management APIs** (accounts, workspaces, vaults, roles, policies, service accounts, Detect configurations, pipelines, connections and more) from TypeScript.

It's an **internal build**, published to Skyflow's JFrog registry, not to public npm. It's used by Skyflow Dev MCP.

## Table of Contents

- [Installation](#installation)
- [Reference](#reference)
- [Usage](#usage)
- [Available APIs](#available-apis)
- [What's new in 2.2.0-dev.e677294](#whats-new-in-220-deve677294)
- [Request and Response Types](#request-and-response-types)
- [Exception Handling](#exception-handling)
- [Advanced](#advanced)
    - [Additional Headers](#additional-headers)
    - [Retries](#retries)
    - [Timeouts](#timeouts)
    - [Aborting Requests](#aborting-requests)
    - [Access Raw Response Data](#access-raw-response-data)
    - [Runtime Compatibility](#runtime-compatibility)
    - [Customizing Fetch Client](#customizing-fetch-client)
- [Releases](#releases)
- [Contributing](#contributing)

## Installation

The package is published to Skyflow's internal JFrog npm registry (`prekarilabs`). Your `.npmrc` needs access to that registry; ask the SDK team if you don't have it, and never commit credentials.

```sh
npm i -s skyflow-node@2.2.0-dev.e677294
```

## Reference

A full reference for this library is available [here](https://github.com/skyflowapi/skyflow-node/blob/release/26.11.30/reference.md).

## Usage

Instantiate and use the client with the following:

```typescript
import { SkyflowClient } from "skyflow-node";

const client = new SkyflowClient({
    baseUrl: "https://manage.skyflowapis.com", // or your environment's management URL
    token: "YOUR_BEARER_TOKEN",
    skyflowAccountId: "YOUR_SKYFLOW_ACCOUNT_ID", // sent as X-Skyflow-Account-ID on every request
});

// PrivacyDB vaults in a workspace
const vaults = await client.vaults.objectVaultServiceListObjectVaults({ workspaceID: "YOUR_WORKSPACE_ID" });

// FlowDB vaults
const flowVaults = await client.flowVaults.list();

// Detect configurations (v2) of a vault
const configs = await client.detectConfigurationsV2.listByVault("YOUR_VAULT_ID", { limit: 25 });
```

## Available APIs

Each group is a property on `SkyflowClient`. See the [reference](#reference) for every method, its parameters and examples.

| Client property | APIs |
|---|---|
| `accounts` | Accounts, regions, resources |
| `audit` | Audit events |
| `authentication` | Auth tokens |
| `connections` | Inbound and outbound connections (gateway), secrets |
| `dataTypes` | Base data types, field templates |
| `detectConfigurations` | Detect configurations (v1, `/v1/detect/configurations`) |
| **`detectConfigurationsV2`** | **Detect configurations (v2, `/v2/detect/configurations`): `create`, `get`, `update`, `delete`, `listByVault`** |
| **`flowVaults`** | **FlowDB vaults (`/v2/vaults`): `list`, `create`, `get`, `update`, `delete`** |
| `functions` | Functions, deployments, environments, tags |
| `keyManagement` | Master keys, cloud provider details |
| `operations` | Long-running operations (`/v2/operations/{id}`) |
| `pipelines` | Pipelines, pipeline runs, pipeline encryption keys |
| `policies` | Policies and rules |
| `roles` | Roles, role assignments, permissions |
| `serviceAccounts` | Service accounts, keys, API keys, signed data token keys |
| `tokenExchange` | STS configurations and tokens |
| `triggers` | Triggers |
| `users` | Users |
| `vaults` | PrivacyDB vaults (`/v1/vaults`) and vault versions |
| `vaultTemplates` | Vault templates |
| `webhooks` | Webhooks |
| `workspaces` | Workspaces and members |

**PrivacyDB and FlowDB vaults use different endpoints.** `client.vaults` (`/v1/vaults`) only returns PrivacyDB vaults, and `client.flowVaults` (`/v2/vaults`) only returns FlowDB vaults. Calling one with the other type's vault ID returns HTTP 400.

## What's new in 2.2.0-dev.e677294

Compared with `2.0.2-dev.ea27c6d` (SK-3344):

- **`client.detectConfigurationsV2`**: Detect configurations v2 (create, get, update, delete, list by vault). The v1 `client.detectConfigurations` is unchanged.
- **`client.flowVaults`**: FlowDB vaults (list, create, get, update, delete).
- New optional fields: `skip_entities` on `Skyflow.DetectConfiguration`, and `condition` (a CEL expression) on `Skyflow.V1AssignRoleRequest`.

Everything else is unchanged: same exports, client options, method names and signatures. Upgrading from `2.0.2-dev.ea27c6d` needs no code changes.

The version number comes from the latest repository tag (`2.2.0`) plus the commit. It's an internal build, not related to the public `skyflow-node` 2.2.0 release.

## Request and Response Types

The SDK exports all request and response types as TypeScript interfaces. Simply import them with the
following namespace:

```typescript
import { Skyflow } from "skyflow-node";

const request: Skyflow.DetectConfigurationsV2ListByVaultRequest = {
    limit: 25,
};
```

## Exception Handling

When the API returns a non-success status code (4xx or 5xx response), a subclass of the following error
will be thrown.

```typescript
import { SkyflowError } from "skyflow-node";

try {
    await client.flowVaults.get("YOUR_VAULT_ID");
} catch (err) {
    if (err instanceof SkyflowError) {
        console.log(err.statusCode);
        console.log(err.message);
        console.log(err.body);
        console.log(err.rawResponse);
    }
}
```

## Advanced

### Additional Headers

If you would like to send additional headers as part of the request, use the `headers` request option.

```typescript
const response = await client.vaults.objectVaultServiceListObjectVaults(..., {
    headers: {
        'X-Custom-Header': 'custom value'
    }
});
```

### Retries

The SDK is instrumented with automatic retries with exponential backoff. A request will be retried as long
as the request is deemed retryable and the number of retry attempts has not grown larger than the configured
retry limit (default: 2).

A request is deemed retryable when any of the following HTTP status codes is returned:

- [408](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/408) (Timeout)
- [429](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429) (Too Many Requests)
- [5XX](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/500) (Internal Server Errors)

Use the `maxRetries` request option to configure this behavior.

```typescript
const response = await client.vaults.objectVaultServiceListObjectVaults(..., {
    maxRetries: 0 // override maxRetries at the request level
});
```

### Timeouts

The SDK defaults to a 60 second timeout. Use the `timeoutInSeconds` option to configure this behavior.

```typescript
const response = await client.vaults.objectVaultServiceListObjectVaults(..., {
    timeoutInSeconds: 30 // override timeout to 30s
});
```

### Aborting Requests

The SDK allows users to abort requests at any point by passing in an abort signal.

```typescript
const controller = new AbortController();
const response = await client.vaults.objectVaultServiceListObjectVaults(..., {
    abortSignal: controller.signal
});
controller.abort(); // aborts the request
```

### Access Raw Response Data

The SDK provides access to raw response data, including headers, through the `.withRawResponse()` method.
The `.withRawResponse()` method returns a promise that results to an object with a `data` and a `rawResponse` property.

```typescript
const { data, rawResponse } = await client.flowVaults.list().withRawResponse();

console.log(data);
console.log(rawResponse.headers['X-My-Header']);
```

### Runtime Compatibility

The SDK defaults to `node-fetch` but will use the global fetch client if present. The SDK works in the following
runtimes:

- Node.js 18+
- Vercel
- Cloudflare Workers
- Deno v1.25+
- Bun 1.0+
- React Native

### Customizing Fetch Client

The SDK provides a way for you to customize the underlying HTTP client / Fetch function. If you're running in an
unsupported environment, or want to add behavior to every request (for example tracing headers), this lets you
wrap or replace it.

```typescript
import { SkyflowClient } from "skyflow-node";

const client = new SkyflowClient({
    ...
    fetcher: // provide your implementation here
});
```

## Releases

| Version | Branch | Changes |
|---|---|---|
| `2.2.0-dev.e677294` | `release/26.11.30` | Detect configurations v2 and FlowDB vaults (SK-3344) |
| `2.0.2-dev.ea27c6d` | `release/25.11.0` | First generated management SDK (SK-2444) |

Internal builds are published by the **Internal Release** workflow when a `release/*` branch is pushed (changes to `*.md` and `package.json` alone don't trigger it). The published version is `<latest repo tag>-dev.<short commit sha>`; it's printed in the workflow's "Bump Version" step. Internal builds don't push a version-bump commit back to the branch.

## Contributing

This library is generated with [Fern](https://buildwithfern.com) from Skyflow's management OpenAPI spec. Don't edit
`src/` or `reference.md` by hand: regenerate them and replace both, otherwise the changes are overwritten by the next
generation.

The generator versions are pinned (Fern CLI `0.94.6`, `fernapi/fern-typescript-node-sdk` `0.51.0`). Newer Fern
versions rename the client, options and methods, which breaks existing users. See SK-3344 for the generation setup.

Contributions to this README are always welcome.
