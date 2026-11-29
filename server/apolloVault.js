import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PROVIDER_DEFAULTS = {
  gemini: 'gemini-3.5-flash-lite',
  ollama: 'llama3.2',
  lmstudio: 'local-model',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-sonnet-latest',
  custom: 'llama-3.3-70b-versatile'
};

const LOCAL_DEFAULT_URLS = {
  ollama: 'http://localhost:11434/v1',
  lmstudio: 'http://localhost:1234/v1'
};

const VAULT_AAD = Buffer.from('dk-studio-apollo-vault-v1', 'utf8');
const DPAPI_ENTROPY_B64 = Buffer.from('DuKichStudio-ApolloVault-v1', 'utf8').toString('base64');

function resolveDefaultVaultDir() {
  const base = process.env.LOCALAPPDATA || path.join(os.homedir(), '.config');
  return path.join(base, 'DuKichStudio');
}

export function maskSecret(secret) {
  const s = String(secret || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '****';
  return `${s.slice(0, 4)}****${s.slice(-4)}`;
}

export function redactSecrets(text, activeKey = '') {
  let out = String(text ?? '');
  const trimmedKey = String(activeKey || '').trim();
  if (trimmedKey.length >= 6) {
    out = out.split(trimmedKey).join('[REDACTED]');
  }
  out = out
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED]')
    .replace(/sk-ant-[0-9A-Za-z_-]{12,}/g, '[REDACTED]')
    .replace(/sk-[0-9A-Za-z_-]{16,}/g, '[REDACTED]');
  return out;
}

function dpapiProtectWindows(rawBuf) {
  const script = [
    '$ErrorActionPreference = "Stop"',
    'Add-Type -AssemblyName System.Security',
    '$inB64 = [Console]::In.ReadToEnd().Trim()',
    '$bytes = [Convert]::FromBase64String($inB64)',
    `$ent = [Convert]::FromBase64String('${DPAPI_ENTROPY_B64}')`,
    '$prot = [System.Security.Cryptography.ProtectedData]::Protect($bytes, $ent, [System.Security.Cryptography.DataProtectionScope]::CurrentUser)',
    '[Console]::Out.Write([Convert]::ToBase64String($prot))'
  ].join('; ');

  const res = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    {
      input: rawBuf.toString('base64'),
      encoding: 'utf8',
      timeout: 10000,
      windowsHide: true
    }
  );
  if (res.status !== 0 || !res.stdout) {
    throw new Error('Windows DPAPI protection failed.');
  }
  return res.stdout.trim();
}

function dpapiUnprotectWindows(wrappedB64) {
  const script = [
    '$ErrorActionPreference = "Stop"',
    'Add-Type -AssemblyName System.Security',
    '$inB64 = [Console]::In.ReadToEnd().Trim()',
    '$bytes = [Convert]::FromBase64String($inB64)',
    `$ent = [Convert]::FromBase64String('${DPAPI_ENTROPY_B64}')`,
    '$raw = [System.Security.Cryptography.ProtectedData]::Unprotect($bytes, $ent, [System.Security.Cryptography.DataProtectionScope]::CurrentUser)',
    '[Console]::Out.Write([Convert]::ToBase64String($raw))'
  ].join('; ');

  const res = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    {
      input: String(wrappedB64 || '').trim(),
      encoding: 'utf8',
      timeout: 10000,
      windowsHide: true
    }
  );
  if (res.status !== 0 || !res.stdout) {
    throw new Error('Windows DPAPI unprotect failed.');
  }
  return Buffer.from(res.stdout.trim(), 'base64');
}

function readOrCreatePosixKek(vaultDir) {
  const kekPath = path.join(vaultDir, 'apollo-master.key');
  if (fs.existsSync(kekPath)) {
    const raw = fs.readFileSync(kekPath, 'utf8').trim();
    const buf = Buffer.from(raw, 'base64');
    if (buf.length === 32) return buf;
  }
  fs.mkdirSync(vaultDir, { recursive: true, mode: 0o700 });
  const fresh = crypto.randomBytes(32);
  fs.writeFileSync(kekPath, fresh.toString('base64') + '\n', { encoding: 'utf8', mode: 0o600 });
  return fresh;
}

function wrapDek(dek, vaultDir) {
  if (process.platform === 'win32') {
    return { mode: 'dpapi-currentuser', blob: dpapiProtectWindows(dek) };
  }
  const kek = readOrCreatePosixKek(vaultDir);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', kek, iv);
  cipher.setAAD(VAULT_AAD);
  const enc = Buffer.concat([cipher.update(dek), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    mode: 'posix-keyfile-gcm',
    blob: JSON.stringify({
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      ct: enc.toString('base64')
    })
  };
}

function unwrapDek(wrapObj, vaultDir) {
  if (!wrapObj || !wrapObj.blob) throw new Error('Invalid wrapped DEK.');
  if (wrapObj.mode === 'dpapi-currentuser' && process.platform === 'win32') {
    return dpapiUnprotectWindows(wrapObj.blob);
  }
  const kek = readOrCreatePosixKek(vaultDir);
  const parsed = JSON.parse(wrapObj.blob);
  const decipher = crypto.createDecipheriv('aes-256-gcm', kek, Buffer.from(parsed.iv, 'base64'));
  decipher.setAAD(VAULT_AAD);
  decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(parsed.ct, 'base64')), decipher.final()]);
}

function encryptSecret(apiKey, vaultDir) {
  const dek = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
  cipher.setAAD(VAULT_AAD);
  const plaintext = Buffer.from(JSON.stringify({ apiKey }), 'utf8');
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  const wrapped = wrapDek(dek, vaultDir);
  return {
    alg: 'aes-256-gcm',
    wrap: wrapped,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: ct.toString('base64')
  };
}

function decryptSecret(secretObj, vaultDir) {
  if (!secretObj || secretObj.alg !== 'aes-256-gcm') return '';
  const dek = unwrapDek(secretObj.wrap, vaultDir);
  const decipher = crypto.createDecipheriv('aes-256-gcm', dek, Buffer.from(secretObj.iv, 'base64'));
  decipher.setAAD(VAULT_AAD);
  decipher.setAuthTag(Buffer.from(secretObj.tag, 'base64'));
  const pt = Buffer.concat([
    decipher.update(Buffer.from(secretObj.ciphertext, 'base64')),
    decipher.final()
  ]);
  const parsed = JSON.parse(pt.toString('utf8'));
  return String(parsed?.apiKey || '').trim();
}

export function createApolloVault({ vaultDir = resolveDefaultVaultDir(), filename = 'apollo-vault.v1.json' } = {}) {
  const vaultPath = path.join(vaultDir, filename);
  let memoryKey = '';
  let loaded = false;
  let diskState = null;

  const normalizeMeta = (raw = {}) => {
    const provider = PROVIDER_DEFAULTS[raw.provider] ? raw.provider : 'gemini';
    const model = String(raw.model || '').trim() || PROVIDER_DEFAULTS[provider];
    const baseUrl = String(raw.baseUrl || '').trim() || LOCAL_DEFAULT_URLS[provider] || '';
    const storageScope = raw.storageScope === 'session' ? 'session' : 'local';
    return { provider, model, baseUrl, storageScope };
  };

  const ensureLoaded = () => {
    if (loaded) return;
    loaded = true;
    if (!fs.existsSync(vaultPath)) {
      diskState = { ...normalizeMeta({}), secret: null };
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(vaultPath, 'utf8'));
      const meta = normalizeMeta(parsed);
      diskState = { ...meta, secret: parsed?.secret || null };
      if (meta.storageScope === 'local' && diskState.secret && !memoryKey) {
        try {
          memoryKey = decryptSecret(diskState.secret, vaultDir);
        } catch {
          memoryKey = '';
        }
      }
    } catch {
      diskState = { ...normalizeMeta({}), secret: null };
    }
  };

  const writeDiskState = (nextState) => {
    fs.mkdirSync(vaultDir, { recursive: true, mode: 0o700 });
    const tmpPath = `${vaultPath}.tmp`;
    const serialized = JSON.stringify(
      {
        version: 1,
        provider: nextState.provider,
        model: nextState.model,
        baseUrl: nextState.baseUrl,
        storageScope: nextState.storageScope,
        secret: nextState.secret || null,
        updatedAt: new Date().toISOString()
      },
      null,
      2
    );
    fs.writeFileSync(tmpPath, serialized + '\n', { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, vaultPath);
    diskState = nextState;
  };

  return {
    vaultPath,
    getPublicConfig() {
      ensureLoaded();
      const key = this.resolveActiveKey();
      return {
        provider: diskState.provider,
        model: diskState.model,
        baseUrl: diskState.baseUrl,
        storageScope: diskState.storageScope,
        hasKey: Boolean(key),
        maskedKey: maskSecret(key)
      };
    },
    resolveActiveKey() {
      ensureLoaded();
      if (memoryKey) return memoryKey;
      if (diskState.storageScope === 'local' && diskState.secret) {
        try {
          memoryKey = decryptSecret(diskState.secret, vaultDir);
        } catch {
          memoryKey = '';
        }
      }
      return memoryKey;
    },
    saveConfig(input = {}) {
      ensureLoaded();
      const meta = normalizeMeta(input);
      const suppliedKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : '';
      const effectiveKey = suppliedKey || this.resolveActiveKey();
      memoryKey = effectiveKey;

      const secret =
        meta.storageScope === 'local' && effectiveKey
          ? encryptSecret(effectiveKey, vaultDir)
          : null;

      writeDiskState({ ...meta, secret });
      return this.getPublicConfig();
    },
    clearKey() {
      ensureLoaded();
      memoryKey = '';
      writeDiskState({
        provider: diskState.provider,
        model: diskState.model,
        baseUrl: diskState.baseUrl,
        storageScope: diskState.storageScope,
        secret: null
      });
      return this.getPublicConfig();
    }
  };
}

export const defaultApolloVault = createApolloVault();
