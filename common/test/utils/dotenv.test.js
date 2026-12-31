// The SDK must not load the working directory's .env file into process.env: only SKYFLOW_CREDENTIALS
// is read from it, for the credential fallback.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

describe('.env handling', () => {
    const originalEnv = process.env;
    let tmpDir;

    const loadUtils = () => {
        let utils;
        jest.isolateModules(() => {
            // Load the SDK utils entry (as an import of the SDK does), then the internal helper it uses.
            require('../../src/utils');
            utils = require('../../src/utils/env-credentials');
        });
        return utils;
    };

    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyflow-dotenv-'));
        fs.writeFileSync(
            path.join(tmpDir, '.env'),
            [
                'SKYFLOW_CREDENTIALS={"from":"dotenv"}',
                'NODE_TLS_REJECT_UNAUTHORIZED=0',
                'HTTPS_PROXY=http://proxy.invalid:8080',
                'APP_DB_URL=postgres://localhost/app',
            ].join('\n'),
        );
        jest.spyOn(process, 'cwd').mockReturnValue(tmpDir);
        process.env = { ...originalEnv };
        delete process.env.SKYFLOW_CREDENTIALS;
        delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
        delete process.env.HTTPS_PROXY;
        delete process.env.APP_DB_URL;
    });

    afterEach(() => {
        process.env = originalEnv;
        jest.restoreAllMocks();
        fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    test('does not copy .env keys into process.env when the SDK is loaded', () => {
        loadUtils();
        expect(process.env.NODE_TLS_REJECT_UNAUTHORIZED).toBeUndefined();
        expect(process.env.HTTPS_PROXY).toBeUndefined();
        expect(process.env.APP_DB_URL).toBeUndefined();
        expect(process.env.SKYFLOW_CREDENTIALS).toBeUndefined();
    });

    test('still reads SKYFLOW_CREDENTIALS from .env for the credential fallback', () => {
        const { getEnvCredentials } = loadUtils();
        expect(getEnvCredentials()).toBe('{"from":"dotenv"}');
    });

    test('a SKYFLOW_CREDENTIALS value in the process environment wins over .env', () => {
        const { getEnvCredentials } = loadUtils();
        process.env.SKYFLOW_CREDENTIALS = '{"from":"process"}';
        expect(getEnvCredentials()).toBe('{"from":"process"}');
    });

    test('returns undefined when there is no .env and no environment variable', () => {
        fs.rmSync(path.join(tmpDir, '.env'));
        const { getEnvCredentials } = loadUtils();
        expect(getEnvCredentials()).toBeUndefined();
    });

    describe('warning about .env keys that are no longer loaded', () => {
        const loadClient = () => {
            let client;
            jest.isolateModules(() => {
                const { BaseSkyflow } = require('../../src/skyflow/base');
                client = class extends BaseSkyflow {
                    constructor(logLevel) {
                        super();
                        this.initializeSkyflow({
                            vaultConfigs: [{ vaultId: 'v', clusterId: 'c', credentials: { apiKey: `sky-ab123-${'a'.repeat(32)}` } }],
                            logLevel,
                        });
                    }

                    buildVaultEntry(config) {
                        return { config };
                    }
                };
            });
            return client;
        };
        let warn;
        beforeEach(() => {
            warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        });

        test('names the missing keys once, without values, even when credentials are passed in code', () => {
            process.env.APP_DB_URL = 'set-by-the-app';
            const Client = loadClient();
            new Client('WARN');
            new Client('WARN');
            expect(warn).toHaveBeenCalledTimes(1);
            const message = warn.mock.calls[0][0];
            expect(message).toContain('these keys are not set: HTTPS_PROXY, NODE_TLS_REJECT_UNAUTHORIZED.');
            expect(message).not.toContain('APP_DB_URL');
            expect(message).not.toContain('proxy.invalid');
        });

        test('stays quiet at the default log level, then warns once a client shows warnings', () => {
            const Client = loadClient();
            new Client(undefined);
            expect(warn).not.toHaveBeenCalled();
            new Client('WARN');
            expect(warn).toHaveBeenCalledTimes(1);
        });

        test('says nothing when .env holds only SKYFLOW_CREDENTIALS', () => {
            fs.writeFileSync(path.join(tmpDir, '.env'), 'SKYFLOW_CREDENTIALS={}');
            const Client = loadClient();
            new Client('WARN');
            expect(warn).not.toHaveBeenCalled();
        });
    });
});
