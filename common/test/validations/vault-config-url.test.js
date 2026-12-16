// clusterId / vaultUrl / connectionUrl / tokenUri must not be able to
// redirect requests (and the bearer token) to a host other than the intended one.
import errorMessages from "../../src/error/messages";
import {
    validateVaultConfig,
    validateUpdateVaultConfig,
    validateConnectionConfig,
    validateUpdateConnectionConfig,
} from "../../src/validations";

const UNSAFE_CLUSTER_IDS = [
    'attacker.com/',
    'attacker.com',
    'a@b',
    'a?b',
    'a#b',
    'a:443',
    'a b',
    'a_b',
    '-abc',
    'abc-',
    'a'.repeat(64),
];

const UNSAFE_URLS = [
    'http://example.com',
    'httpsx://evil.host',
    'ftp://example.com',
    'https://user:pass@example.com',
    'https://skyflow.com@evil.host',
    'not-a-url',
];

describe('validateVaultConfig - clusterId format', () => {
    test.each(UNSAFE_CLUSTER_IDS)('rejects clusterId %j', (clusterId) => {
        expect(() => validateVaultConfig({ vaultId: 'vault-id', clusterId }))
            .toThrow(errorMessages.INVALID_CLUSTER_ID_FORMAT);
    });

    test.each(['abc', 'ABC-123', 'ebfc9bee4242', ' abc ', 'abc\n'])('accepts clusterId %j', (clusterId) => {
        expect(() => validateVaultConfig({ vaultId: 'vault-id', clusterId })).not.toThrow();
    });

    test('keeps the existing error for an empty clusterId', () => {
        expect(() => validateVaultConfig({ vaultId: 'vault-id', clusterId: '' }))
            .toThrow(errorMessages.INVALID_CLUSTER_ID.replace('%s1', 'vault-id'));
    });
});

describe('validateUpdateVaultConfig - clusterId format', () => {
    test.each(UNSAFE_CLUSTER_IDS)('rejects clusterId %j', (clusterId) => {
        expect(() => validateUpdateVaultConfig({ vaultId: 'vault-id', clusterId }))
            .toThrow(errorMessages.INVALID_CLUSTER_ID_FORMAT);
    });

    test('allows clusterId to be omitted on update', () => {
        expect(() => validateUpdateVaultConfig({ vaultId: 'vault-id' })).not.toThrow();
    });
});

describe('vaultUrl override', () => {
    test.each(UNSAFE_URLS)('validateVaultConfig rejects vaultUrl %j', (vaultUrl) => {
        expect(() => validateVaultConfig({ vaultId: 'vault-id', clusterId: 'abc', vaultUrl }))
            .toThrow(errorMessages.INVALID_VAULT_URL);
    });

    test.each(UNSAFE_URLS)('validateUpdateVaultConfig rejects vaultUrl %j', (vaultUrl) => {
        expect(() => validateUpdateVaultConfig({ vaultId: 'vault-id', vaultUrl }))
            .toThrow(errorMessages.INVALID_VAULT_URL);
    });

    test.each(['', '   ', 123, null])('rejects non-URL vaultUrl %j', (vaultUrl) => {
        expect(() => validateVaultConfig({ vaultId: 'vault-id', clusterId: 'abc', vaultUrl }))
            .toThrow(errorMessages.INVALID_VAULT_URL);
    });

    test('accepts an https vaultUrl', () => {
        expect(() => validateVaultConfig({
            vaultId: 'vault-id',
            clusterId: 'abc',
            vaultUrl: 'https://abc.skyvault.skyflowapis.com',
        })).not.toThrow();
    });

    test('vaultUrl is optional', () => {
        expect(() => validateVaultConfig({ vaultId: 'vault-id', clusterId: 'abc' })).not.toThrow();
    });
});

describe('connectionUrl - scheme and userinfo checks', () => {
    test.each(UNSAFE_URLS)('validateConnectionConfig rejects connectionUrl %j', (connectionUrl) => {
        expect(() => validateConnectionConfig({ connectionId: 'conn-id', connectionUrl }))
            .toThrow(errorMessages.INVALID_CONNECTION_URL);
    });

    test.each(UNSAFE_URLS)('validateUpdateConnectionConfig rejects connectionUrl %j', (connectionUrl) => {
        expect(() => validateUpdateConnectionConfig({ connectionId: 'conn-id', connectionUrl }))
            .toThrow(errorMessages.INVALID_CONNECTION_URL);
    });

    test('accepts an https connectionUrl', () => {
        expect(() => validateConnectionConfig({
            connectionId: 'conn-id',
            connectionUrl: 'https://abc.gateway.skyflowapis.com/v1/gateway/outboundRoutes/xyz',
        })).not.toThrow();
    });
});
