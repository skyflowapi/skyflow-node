// Internal: kept out of utils/index.ts so it is not re-exported as public API.
import dotenv from "dotenv";
import process from "process";

/**
 * Reads SKYFLOW_CREDENTIALS from a `.env` file in the working directory without loading the file into
 * `process.env`. The SDK must not change the host process environment: a stray `.env` key such as
 * NODE_TLS_REJECT_UNAUTHORIZED or HTTPS_PROXY would otherwise affect every request the application makes.
 */
function readDotenvCredentials(): string | undefined {
    try {
        const parsed = dotenv.config({ processEnv: {} }).parsed;
        return parsed?.SKYFLOW_CREDENTIALS;
    } catch (_e) {
        return undefined;
    }
}

const DOTENV_SKYFLOW_CREDENTIALS = readDotenvCredentials();

/**
 * @returns SKYFLOW_CREDENTIALS from the process environment, falling back to the `.env` file. A value set
 * in the process environment wins, as it did when the SDK loaded `.env` into `process.env`.
 * @internal
 */
export function getEnvCredentials(): string | undefined {
    return process.env.SKYFLOW_CREDENTIALS !== undefined
        ? process.env.SKYFLOW_CREDENTIALS
        : DOTENV_SKYFLOW_CREDENTIALS;
}
