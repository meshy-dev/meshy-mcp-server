import assert from 'node:assert/strict';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const npmOrigin = 'https://registry.npmjs.org';
const packageName = '@meshy-ai/meshy-mcp-server';
const serverName = 'ai.meshy/meshy-mcp';
const hostedUrl = 'https://mcp.meshy.ai/mcp';
const registryOrigin = 'https://registry.modelcontextprotocol.io';
const officialMetadata = 'io.modelcontextprotocol.registry/official';
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[\w.-]+)?(?:\+[\w.-]+)?$/;

export function checkRelease(pkg, lock, changelog, manifest, tag) {
  const { name, version, mcpName } = pkg;
  assert.ok(name === packageName && versionPattern.test(version), 'Invalid npm release identity');
  assert.ok(tag === undefined || tag === `v${version}`, 'Release tag must match package.json');
  const lockedPackage = lock.packages?.[''];
  assert.ok(lock.name === name && lock.version === version &&
    lockedPackage?.name === name && lockedPackage.version === version,
    'package-lock.json must match package.json');
  // Earlier npm releases can still be retried from their original tags.
  if (/^0\.[0-6]\./.test(version) && manifest === undefined && mcpName === undefined) return;

  assert.ok(changelog.split('\n').some(line => line === `## [${version}]` || line.startsWith(`## [${version}] - `)),
    'CHANGELOG.md must have an entry for the release version');
  assert.ok(manifest?.name === serverName && mcpName === serverName && manifest.version === version,
    'server.json must match the npm mcpName and release version');

  const [remote] = manifest.remotes ?? [];
  assert.ok(manifest.remotes?.length === 1 && remote?.type === 'streamable-http' && remote.url === hostedUrl,
    'Expected one Meshy Streamable HTTP remote');
  const [local] = manifest.packages ?? [];
  assert.ok(manifest.packages?.length === 1 && local?.registryType === 'npm' &&
    local.registryBaseUrl === npmOrigin && local.identifier === name && local.version === version &&
    local.transport?.type === 'stdio', 'Expected one versioned Meshy npm stdio package');
  const [key] = local.environmentVariables ?? [];
  assert.ok(local.environmentVariables?.length === 1 && key?.name === 'MESHY_API_KEY' &&
    key.isRequired === true && key.isSecret === true, 'Expected MESHY_API_KEY to be required and secret');
}

async function getExactVersion(url, service, matches, { request = fetch, attempts = 1, pause = delay } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const response = await request(url, {
      redirect: 'error',
      headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 200) {
      assert.ok(matches(await response.json()), `${service} exact-version metadata does not match the release`);
      return true;
    }
    await response.body?.cancel();
    assert.ok(response.status === 404, `${service} exact-version request returned HTTP ${response.status}`);
    if (attempt < attempts) await pause(5_000);
  }
  return false;
}

export function probeNpm(pkg, options) {
  const { name, version, mcpName } = pkg;
  const url = `${npmOrigin}/${encodeURIComponent(name)}/${encodeURIComponent(version)}`;
  return getExactVersion(url, 'npm', record =>
    record?.name === name && record.version === version &&
    (mcpName === undefined || record.mcpName === mcpName), options);
}

export function probeRegistry(manifest, options) {
  const { name, version, packages, remotes } = manifest;
  const url = `${registryOrigin}/v0.1/servers/${encodeURIComponent(name)}/versions/${encodeURIComponent(version)}?include_deleted=true`;
  return getExactVersion(url, 'MCP Registry', record =>
    record?.server?.name === name && record.server.version === version &&
    isDeepStrictEqual(record.server.packages, packages) && isDeepStrictEqual(record.server.remotes, remotes) &&
    record._meta?.[officialMetadata]?.status === 'active', options);
}

async function main() {
  const [command, dir = '.'] = process.argv.slice(2);
  const readJson = file => JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const pkg = readJson('package.json');
  const manifest = existsSync(join(dir, 'server.json')) ? readJson('server.json') : undefined;
  const output = (name, value) => appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);

  switch (command) {
    case 'manifest':
      checkRelease(pkg, readJson('package-lock.json'), readFileSync(join(dir, 'CHANGELOG.md'), 'utf8'),
        manifest, process.env.RELEASE_TAG || undefined);
      if (process.env.GITHUB_OUTPUT) {
        output('version', pkg.version);
        output('registry', Boolean(manifest));
      }
      break;
    case 'npm-probe':
      output('exists', await probeNpm(pkg));
      break;
    case 'npm-wait':
      assert.ok(await probeNpm(pkg, { attempts: 12 }), 'Expected npm version is missing');
      break;
    case 'registry-probe':
      output('exists', await probeRegistry(manifest));
      break;
    case 'registry-wait':
      assert.ok(await probeRegistry(manifest, { attempts: 12 }), 'Expected MCP Registry version is missing');
      break;
    default:
      throw new Error('Unknown release check');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
