// Internal: kept out of utils/index.ts so it is not re-exported as public API.
import dotenv from "dotenv";
import process from "process";

/**
 * Reads SKYFLOW_CREDENTIALS from a `.env` file in the working directory without loading the file into
 * `process.env`. The SDK must not change the host process environment: a stray `.env` key such as
 * NODE_TLS_REJECT_UNAUTHORIZED or HTTPS_PROXY would otherwise affect every request the application makes.
 */
function readDotenv(): { credentials?: string; otherKeys: string[] } {
    try {
        const { SKYFLOW_CREDENTIALS: credentials, ...others } = dotenv.config({ processEnv: {} }).parsed ?? {};
        return { credentials, otherKeys: Object.keys(others) };
    } catch (_e) {
        return { otherKeys: [] };
    }
}

const DOTENV = readDotenv();

/**
 * @returns SKYFLOW_CREDENTIALS from the process environment, falling back to the `.env` file. A value set
 * in the process environment wins, as it did when the SDK loaded `.env` into `process.env`.
 * @internal
 */
export function getEnvCredentials(): string | undefined {
    return process.env.SKYFLOW_CREDENTIALS !== undefined
        ? process.env.SKYFLOW_CREDENTIALS
        : DOTENV.credentials;
}

/**
 * @returns the names of the `.env` keys that earlier releases loaded into `process.env` and this one
 * doesn't: every key but SKYFLOW_CREDENTIALS that the application hasn't set itself.
 * @internal
 */
export function getUnloadedDotenvKeys(): string[] {
    return DOTENV.otherKeys.filter((key) => process.env[key] === undefined).sort();
}
