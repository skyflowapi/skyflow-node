import {
  BaseSkyflow,
  BaseVaultEntry,
  buildClusterURL,
  Env,
  MessageType,
  SkyflowConfig,
  VaultConfig,
  logs,
  printLog,
  setSdkIdentity,
} from 'skyflow-common';
import VaultClient from '../client';
import VaultController from '../controller/vault';
import DetectController from '../controller/detect';
import { SDK_NAME, SDK_VERSION } from '../version';

// Stamp the SDK identity so telemetry and errors self-report FlowVault.
setSdkIdentity({ name: SDK_NAME, version: SDK_VERSION });

// FlowVault (v3) is hosted on the `skyvault.*` subdomain, a DIFFERENT host than
// the shared `getVaultURL` (`vault.*`, used by skyvault). All four confirmed.
function getFlowVaultURL(clusterId: string, env: Env): string {
  switch (env) {
    case Env.SANDBOX:
      return buildClusterURL(clusterId, 'skyvault.skyflowapis-preview.com');
    case Env.DEV:
      return buildClusterURL(clusterId, 'skyvault.skyflowapis.dev');
    case Env.STAGE:
      return buildClusterURL(clusterId, 'skyvault.skyflowapis.tech');
    case Env.PROD:
    default:
      return buildClusterURL(clusterId, 'skyvault.skyflowapis.com');
  }
}

interface ClientEntry extends BaseVaultEntry<VaultClient> {
  vaultController: VaultController;
  detectController: DetectController;
}

/**
 * Skyflow is the FlowVault SDK facade. Vault-config / credential / log-level
 * management comes from the shared `BaseSkyflow` in `common`; this layer
 * builds its own VaultClient plus the vault and detect controllers and exposes
 * `vault(vaultId?)` and `detect(vaultId?)`. (FlowVault has no connections.)
 */
class Skyflow extends BaseSkyflow<ClientEntry> {
  constructor(config: SkyflowConfig) {
    super();
    this.initializeSkyflow(config);
    printLog(logs.infoLogs.CLIENT_INITIALIZED, MessageType.LOG, this.logLevel);
  }

  protected buildVaultEntry(config: VaultConfig): ClientEntry {
    const env = config.env || Env.PROD;
    const vaultUrl = config.vaultUrl || getFlowVaultURL(config.clusterId, env);
    const client = new VaultClient(
      vaultUrl,
      config.vaultId,
      config?.credentials,
      this.commonCredentials,
      this.logLevel,
      { timeout: config.timeout, maxRetries: config.maxRetries },
    );
    const vaultController = new VaultController(client);
    const detectController = new DetectController(client);
    return { config, client, vaultController, detectController };
  }

  vault(vaultId?: string): VaultController {
    return this.resolveVaultEntry(vaultId).vaultController;
  }

  detect(vaultId?: string): DetectController {
    return this.resolveVaultEntry(vaultId).detectController;
  }
}

export default Skyflow;
