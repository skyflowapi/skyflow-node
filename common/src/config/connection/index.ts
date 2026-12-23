//imports
import Credentials from "../credentials";

interface ConnectionConfig {
    connectionUrl: string;
    connectionId: string;
    credentials?: Credentials;
    /**
     * Per-request timeout in seconds for invoke connection calls, up to 2147483.647.
     * Defaults to 60 seconds when unset.
     */
    timeout?: number;
}

export default ConnectionConfig;
