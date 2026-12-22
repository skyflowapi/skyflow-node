import SkyflowError from "../error";
import { getSdkIdentity } from "../identity";
import { generateBearerToken, generateBearerTokenFromCreds } from "../service-account";
import type { BearerTokenOptions } from "../service-account";
import Credentials, { ApiKeyCredentials, PathCredentials, StringCredentials, TokenCredentials } from "../config/credentials";
import { getEnvCredentials } from "./env-credentials";
import logs from "./logs";
import os from 'os';
import process from "process";
import SKYFLOW_ERROR_CODE from "../error/codes";
import { isExpired } from "./jwt-utils";
import { isValidAPIKey } from "../validations";
import { StringKeyValueMapType } from "../types";

export const SDK = {
    METRICS_HEADER_KEY: "sky-metadata",
} as const;

export const SKYFLOW = {
    ID: "skyflowId",
    LEGACY_ID: "skyflow_id",
    AUTH_HEADER_KEY: "x-skyflow-authorization",
} as const;

export const BAD_REQUEST = "Bad Request";

export const REQUEST = {
    ID_KEY: "x-request-id",
} as const;

export const CONFIG = {
    LOGLEVEL: "loglevel",
    CREDENTIALS: "credentials",
    VAULT_ID: "vaultId",
    CONNECTION_ID: "connectionId",
    VAULT: "vault",
    CONNECTION: "connection",
} as const;

export enum TokenMode {
    DISABLE = 'DISABLE',
    ENABLE = 'ENABLE',
    ENABLE_STRICT = 'ENABLE_STRICT'
};

export enum LogLevel {
    WARN = 'WARN',
    INFO = 'INFO',
    DEBUG = 'DEBUG',
    ERROR = 'ERROR',
    OFF = 'OFF'
}

export enum AuthType {
    TOKEN = 'TOKEN',
    API_KEY = 'API_KEY'
}

export enum MessageType {
    LOG = 'LOG',
    WARN = 'WARN',
    ERROR = 'ERROR',
}

export enum RequestMethod {
    POST = 'POST',
    GET = 'GET',
    PUT = 'PUT',
    PATCH = 'PATCH',
}

export enum Env {
    DEV = 'DEV',
    STAGE = 'STAGE',
    SANDBOX = 'SANDBOX',
    PROD = 'PROD',
}

export enum RedactionType {
    DEFAULT = 'DEFAULT',
    PLAIN_TEXT = 'PLAIN_TEXT',
    MASKED = 'MASKED',
    REDACTED = 'REDACTED',
}

export enum OrderByEnum {
    ASCENDING = 'ASCENDING',
    DESCENDING = 'DESCENDING',
    NONE = 'NONE'
};

export const TYPES = {
    INSERT: 'INSERT',
    INSERT_BATCH: 'INSERT_BATCH',
    DETOKENIZE: 'DETOKENIZE',
    TOKENIZE: 'TOKENIZE',
    DELETE: 'DELETE',
    UPDATE: 'UPDATE',
    GET: 'GET',
    FILE_UPLOAD: 'FILE_UPLOAD',
    QUERY: 'QUERY',
    DETECT: 'DETECT',
    INVOKE_CONNECTION: 'INVOKE_CONNECTION',
};

export const CONTROLLER_TYPES = {
    DETECT: 'DETECT',
    VAULT: 'VAULT',
    CONNECTION: 'CONNECTION',
}


// HTTP Status Codes
export const HTTP_STATUS_CODE = {
    OK: 200,
    BAD_REQUEST: 400,
    INTERNAL_SERVER_ERROR: 500,
} as const;

// Content Types
export const CONTENT_TYPE = {
    APPLICATION_JSON: 'application/json',
    APPLICATION_X_WWW_FORM_URLENCODED: 'application/x-www-form-urlencoded',
    TEXT_PLAIN: 'text/plain',
    MULTIPART_FORM_DATA: 'multipart/form-data',
    TEXT_XML: 'text/xml',
    APPLICATION_XML: 'application/xml',
    TEXT_HTML: 'text/html',
} as const;

// HTTP Headers
const _CONTENT_TYPE_HEADER = 'Content-Type';
export const HTTP_HEADER = {
    CONTENT_TYPE: _CONTENT_TYPE_HEADER,
    CONTENT_TYPE_LOWER: _CONTENT_TYPE_HEADER.toLowerCase(),
    X_REQUEST_ID: 'x-request-id',
    ERROR_FROM_CLIENT: 'error-from-client',
} as const;

// Encoding Types
export const ENCODING_TYPE = {
    UTF8: 'utf8',
    BASE64: 'base64',
    BINARY: 'binary',
} as const;

// JWT Constants
export const JWT = {
    ALGORITHM_RS256: 'RS256',
    GRANT_TYPE_JWT_BEARER: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    ISSUER_SDK: 'sdk',
    SIGNED_TOKEN_PREFIX: 'signed_token_',
    ROLE_PREFIX: 'role:',
} as const;

// API Key Prefix
export const API_KEY = {
    PREFIX: 'sky-',
} as const;

// URL Protocol
export const URL_PROTOCOL = {
    HTTPS: 'https',
} as const;

// Boolean String Values
export const BOOLEAN_STRING = {
    TRUE: 'true',
} as const;


export interface ISkyflowError {
    httpStatus?: string | number | null,
    /** @deprecated Use httpStatus instead. Will be removed in v3. */
    http_status?: string | number | null,
    grpcCode?: string | number | null,
    /** @deprecated Use grpcCode instead. Will be removed in v3. */
    grpc_code?: string | number | null,
    httpCode?: string | number | null | undefined,
    /** @deprecated Use httpCode instead. Will be removed in v3. */
    http_code?: string | number | null | undefined,
    message: string,
    requestId?: string | null,
    /** @deprecated Use requestId instead. Will be removed in v3. */
    request_ID?: string | null,
    details?: Array<string> | null,
}

export interface SkyflowRecordError {
    error: string,
    requestId: string | null,
    /** @deprecated Use requestId instead. Will be removed in v3. */
    request_ID?: string | null,
    httpCode?: string | number | null,
    requestIndex?: number | null,
    token?: string | null,
}

export interface AuthInfo {
    key: string,
    type: AuthType
}

/**
 * A cluster ID must be a single DNS label: letters, digits and hyphens,
 * 1-63 characters, not starting or ending with a hyphen. Anything else
 * (`/ @ ? # : .`, whitespace, ...) could change the host the SDK talks to.
 */
export const CLUSTER_ID_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;

export const isValidClusterId = (clusterId: unknown): boolean =>
    typeof clusterId === 'string' && CLUSTER_ID_REGEX.test(clusterId.trim());

/**
 * Builds `https://<clusterId>.<domain>` after checking that `clusterId` is a
 * valid DNS label, so it can never relocate the request to another host.
 */
export function buildClusterURL(clusterId: string, domain: string): string {
    if (!isValidClusterId(clusterId)) {
        throw new SkyflowError(SKYFLOW_ERROR_CODE.INVALID_CLUSTER_ID_FORMAT);
    }
    return `https://${clusterId.trim()}.${domain}`;
}

export function getVaultURL(clusterId: string, env: Env) {
    switch (env) {
        case Env.SANDBOX:
            return buildClusterURL(clusterId, 'vault.skyflowapis-preview.com');
        case Env.DEV:
            return buildClusterURL(clusterId, 'vault.skyflowapis.dev');
        case Env.STAGE:
            return buildClusterURL(clusterId, 'vault.skyflowapis.tech');
        case Env.PROD:
        default:
            return buildClusterURL(clusterId, 'vault.skyflowapis.com');
    }
}

export function getConnectionBaseURL(clusterId: string, env: Env) {
    switch (env) {
        case Env.SANDBOX:
            return buildClusterURL(clusterId, 'gateway.skyflowapis-preview.com');
        case Env.DEV:
            return buildClusterURL(clusterId, 'gateway.skyflowapis.dev');
        case Env.STAGE:
            return buildClusterURL(clusterId, 'gateway.skyflowapis.tech');
        case Env.PROD:
        default:
            return buildClusterURL(clusterId, 'gateway.skyflowapis.com');
    }
}

export function validateToken(token: string) {
    if (isExpired(token)) {
        throw new SkyflowError(SKYFLOW_ERROR_CODE.TOKEN_EXPIRED);
    }
    return token;
}

export function removeSDKVersion(message: string): string {
    const sdkVersionPattern = /Skyflow Node SDK v[\d\.a-zA-Z\-]+/;
    const cleanedMessage = message.replace(sdkVersionPattern, '').trim();
    return cleanedMessage;
}

// Helper function to generate token based on credentials
export async function getToken(credentials: Credentials, logLevel?: LogLevel): Promise<{ accessToken: string }> {
    if ('credentialsString' in credentials) {
        const stringCred = credentials as StringCredentials;
        printLog(logs.infoLogs.USING_CREDENTIALS_STRING, MessageType.LOG, logLevel);
        
        const options: BearerTokenOptions = {
            roleIds: stringCred.roles,
            ctx: stringCred.context,
            logLevel,
        };

        if (stringCred.tokenUri !== undefined) {
            options.tokenUri = stringCred.tokenUri;
        }

        return generateBearerTokenFromCreds(stringCred.credentialsString, options);
    }

    if ('path' in credentials) {
        const pathCred = credentials as PathCredentials;
        printLog(logs.infoLogs.USING_PATH, MessageType.LOG, logLevel);
        
        const options: BearerTokenOptions = {
            roleIds: pathCred.roles,
            ctx: pathCred.context,
            logLevel,
        };

        if (pathCred.tokenUri !== undefined) {
            options.tokenUri = pathCred.tokenUri;
        }

        return generateBearerToken(pathCred.path, options);
    }

    throw new SkyflowError(SKYFLOW_ERROR_CODE.INVALID_CREDENTIALS);
}

export async function getBearerToken(credentials?: Credentials, logLevel?: LogLevel): Promise<AuthInfo> {
    try {
        // If no credentials and no environment variable, throw error
        const envCredentials = credentials ? undefined : getEnvCredentials();
        if (!credentials && envCredentials === undefined) {
            throw new SkyflowError(SKYFLOW_ERROR_CODE.EMPTY_CREDENTIALS);
        }

        // If credentials are missing but environment variable exists, use it
        if (!credentials && envCredentials) {
            printLog(logs.infoLogs.USING_SKYFLOW_CREDENTIALS_ENV, MessageType.LOG, logLevel);
            credentials = {
                credentialsString: envCredentials
            } as StringCredentials;
        }

        // Handle ApiKeyCredentials
        if ('apiKey' in credentials!) {
            const apiKeyCred = credentials as ApiKeyCredentials;
            if (apiKeyCred.apiKey.trim().length > 0 && isValidAPIKey(apiKeyCred.apiKey)) {
                printLog(logs.infoLogs.USING_KEY, MessageType.LOG, logLevel);
                return { type: AuthType.API_KEY, key: apiKeyCred.apiKey };
            }
            throw new SkyflowError(SKYFLOW_ERROR_CODE.INVALID_KEY);
        }

        // Handle TokenCredentials
        if ('token' in credentials!) {
            const tokenCred = credentials as TokenCredentials;
            printLog(logs.infoLogs.USING_BEARER_TOKEN, MessageType.LOG, logLevel);
            return { type: AuthType.TOKEN, key: validateToken(tokenCred.token) };
        }

        printLog(logs.infoLogs.BEARER_TOKEN_LISTENER, MessageType.LOG, logLevel);

        // Generate token based on provided credentials
        const token = await getToken(credentials!, logLevel);

        printLog(logs.infoLogs.BEARER_TOKEN_RESOLVED, MessageType.LOG, logLevel);

        return { type: AuthType.TOKEN, key: token.accessToken };

    } catch (err) {
        throw new SkyflowError(SKYFLOW_ERROR_CODE.INVALID_CREDENTIALS);
    }
}

export function getBaseUrl(url: string): string {
    try {
        const parsedUrl = new URL(url);
        return `${parsedUrl.protocol}//${parsedUrl.hostname}`;
    } catch (error) {
        return '';
    }
}

export function fillUrlWithPathAndQueryParams(url: string,
    pathParams?: StringKeyValueMapType,
    queryParams?: StringKeyValueMapType) {
    let filledUrl = url;
    if (pathParams) {
        Object.entries(pathParams).forEach(([key, value]) => {
            filledUrl = filledUrl.replace(`{${key}}`, String(value));
        });
        }
    if (queryParams) {
        filledUrl += '?';
        Object.entries(queryParams).forEach(([key, value]) => {
            filledUrl += `${key}=${value}&`;
        });
        filledUrl = filledUrl.substring(0, filledUrl.length - 1);
    }
    return filledUrl;
}

export const LogLevelOptions = {
    DEBUG: {
        showDebugLogs: true, showInfoLogs: true, showWarnLogs: true, showErrorLogs: true,
    },
    INFO: {
        showDebugLogs: false, showInfoLogs: true, showWarnLogs: true, showErrorLogs: true,
    },
    WARN: {
        showDebugLogs: false, showInfoLogs: false, showWarnLogs: true, showErrorLogs: true,
    },
    ERROR: {
        showDebugLogs: false, showInfoLogs: false, showWarnLogs: false, showErrorLogs: true,
    },
    OFF: {
        showDebugLogs: false, showInfoLogs: false, showWarnLogs: false, showErrorLogs: false,
    }
};


export const printLog = (message: string, messageType: MessageType, logLevel: LogLevel = LogLevel.ERROR) => {
    const {
        showDebugLogs, showInfoLogs, showWarnLogs, showErrorLogs,
    } = LogLevelOptions[logLevel];
    const version = getSdkIdentity().version ? `v${getSdkIdentity().version}` : '';
    if (messageType === MessageType.LOG && showDebugLogs) {
        // eslint-disable-next-line no-console
        console.log(`DEBUG: [Skyflow Node SDK ${version}] ` + message);
    } else if (messageType === MessageType.LOG && showInfoLogs) {
        // eslint-disable-next-line no-console
        console.log(`INFO: [Skyflow Node SDK ${version}] ` + message);
    } else if (messageType === MessageType.WARN && showWarnLogs) {
        // eslint-disable-next-line no-console
        console.warn(`WARN: [Skyflow Node SDK ${version}] ` + message);
    } else if (messageType === MessageType.ERROR && showErrorLogs) {
        // eslint-disable-next-line no-console
        console.error(`ERROR: [Skyflow Node SDK ${version}] ` + message);
    }
};

export const parameterizedString = (message: string, ...args: Array<string | number | number[] | LogLevel | LogLevel[] | string[]>) => {
    const str = message;
    if (!str) return '';
    return str.replace(/%s[0-9]+/g, (matchedStr: string | number) => {
        const variableIndex = parseInt((matchedStr as string).replace('%s', '')) - 1;
        return args[variableIndex] as string;
    });
};

export const generateSDKMetrics = (logLevel?: LogLevel) => {
    let sdkNameVersion = "";
    let clientDeviceModel = "";
    let clientOSDetails = "";
    let runtimeDetails = "";
    try {
        sdkNameVersion = `${getSdkIdentity().name ? `${getSdkIdentity().name}@` : ""}${getSdkIdentity().version ? getSdkIdentity().version : ""
            }`;
    } catch (err) {
        printLog(
            parameterizedString(logs.infoLogs.UNABLE_TO_GENERATE_SDK_METRIC, "sdkNameVersion")
            , MessageType.LOG,
            logLevel
        );
        sdkNameVersion = "";
    }

    try {
        clientDeviceModel = `${process.platform ? `${process.platform}` : ""} ${process.arch ? process.arch : ""
            }`;
    } catch (err) {
        printLog(
            parameterizedString(logs.infoLogs.UNABLE_TO_GENERATE_SDK_METRIC, "clientDeviceModel")
            , MessageType.LOG,
            logLevel
        );
        clientDeviceModel = "";
    }

    try {
        clientOSDetails = `${os.release() && os.platform() ? os.platform() + '-' + os.release() : ""}`;
    } catch (err) {
        printLog(
            parameterizedString(logs.infoLogs.UNABLE_TO_GENERATE_SDK_METRIC, "clientOSDetails")
            , MessageType.LOG,
            logLevel
        );
        clientOSDetails = "";
    }

    try {
        runtimeDetails = `${process.version ? `Node@${process.version}` : ""}`;
    } catch (err) {
        printLog(
            parameterizedString(logs.infoLogs.UNABLE_TO_GENERATE_SDK_METRIC, "runtimeDetails")
            , MessageType.LOG,
            logLevel
        );
        runtimeDetails = "";
    }

    return {
        sdk_name_version: sdkNameVersion,
        sdk_client_device_model: clientDeviceModel,
        sdk_client_os_details: clientOSDetails,
        sdk_runtime_details: runtimeDetails,
    };
};

/**
 * True only for an absolute `https:` URL with a host and no embedded
 * credentials. The URL is parsed first and the parsed protocol is checked, so
 * look-alike schemes (`httpsx://`) and userinfo tricks
 * (`https://skyflow.com@evil.host`) are rejected.
 */
export const isValidURL = (url: string): boolean => {
    if (typeof url !== 'string' || url.trim().length === 0) {
        return false;
    }
    try {
        const parsed = new URL(url);
        return (
            parsed.protocol === `${URL_PROTOCOL.HTTPS}:` &&
            parsed.hostname.length > 0 &&
            !parsed.username &&
            !parsed.password
        );
    } catch (err) {
        return false;
    }
};


export function objectToXML(obj: any, rootName: string = "root"): string {
  if (obj === null || obj === undefined) return '';
  function convertToXML(data: any, nodeName: string): string {
    if (data === null || data === undefined) {
      return `<${nodeName}/>`;
    }

    if (typeof data === "object" && !Array.isArray(data)) {
      let xml = `<${nodeName}>`;
      for (const [key, value] of Object.entries(data)) {
        xml += convertToXML(value, key);
      }
      xml += `</${nodeName}>`;
      return xml;
    }

    if (Array.isArray(data)) {
      return data.map((item) => convertToXML(item, nodeName)).join("");
    }

    // Escape special XML characters
    const escapedValue = String(data)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");

    return `<${nodeName}>${escapedValue}</${nodeName}>`;
  }

  const xmlContent = Object.entries(obj)
    .map(([key, value]) => convertToXML(value, key))
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?><${rootName}>${xmlContent}</${rootName}>`;
}