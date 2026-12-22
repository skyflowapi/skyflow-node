import SkyflowError from "../../src/error";
import errorMessages from "../../src/error/messages";
import { validateConnectionConfig, validateUpdateConnectionConfig } from "../../src/validations";

const baseConfig = {
    connectionId: "conn-id",
    connectionUrl: "https://connection.example.com",
};

describe.each([
    ['validateConnectionConfig', validateConnectionConfig],
    ['validateUpdateConnectionConfig', validateUpdateConnectionConfig],
])('%s timeout', (_name, validate) => {
    test.each([undefined, 1, 0.5, 60, 300, 0.0015, 1.0015, 2147483.647])('accepts %p', (timeout) => {
        expect(() => validate({ ...baseConfig, timeout })).not.toThrow();
    });

    test.each([0, -1, NaN, Infinity, '60', null, {}, 2147483.648, 2147484, 4294968, 1e12])('rejects %p', (timeout) => {
        expect(() => validate({ ...baseConfig, timeout })).toThrow(SkyflowError);
        expect(() => validate({ ...baseConfig, timeout })).toThrow(errorMessages.INVALID_CONNECTION_TIMEOUT);
    });
});
