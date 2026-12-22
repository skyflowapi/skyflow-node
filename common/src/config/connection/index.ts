//imports
import Credentials from "../credentials";

interface ConnectionConfig {
    connectionUrl: string;
    connectionId: string;
    credentials?: Credentials;
    /**
     * Per-request timeout in seconds for invoke connection calls, up to 2147483.647.
     * When unset, the SDK adds no timeout of its own.
     */
    timeout?: number;
}

export default ConnectionConfig;
