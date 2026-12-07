import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { checkRelease, probeNpm, probeRegistry } from '../.github/scripts/check-release.mjs';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
const manifest = JSON.parse(read('server.json'));
const changelog = read('CHANGELOG.md');

test('the release manifest, npm metadata, lockfile, changelog and tag agree', () => {
  checkRelease(pkg, lock, changelog, manifest, `v${pkg.version}`);
});

test('release checks reject an incorrect tag, lockfile, changelog or listing', () => {
  assert.throws(() => checkRelease(pkg, lock, changelog, manifest, 'v0.0.1'), /tag/);
  assert.throws(() => checkRelease(pkg, { ...lock, version: '0.0.1' }, changelog, manifest), /lock/);
  assert.throws(() => checkRelease(pkg, lock, '', manifest), /CHANGELOG/);
  assert.throws(() => checkRelease(pkg, lock, changelog), /server.json/);
  assert.throws(() => checkRelease(pkg, lock, changelog, { ...manifest, remotes: [] }), /Streamable HTTP/);
  const wrongPackage = structuredClone(manifest);
  wrongPackage.packages[0].environmentVariables[0].isSecret = false;
  assert.throws(() => checkRelease(pkg, lock, changelog, wrongPackage), /required and secret/);
});

test('historical npm releases can still be retried without a Registry manifest', () => {
  const version = '0.6.13';
  const oldPackage = { name: pkg.name, version };
  const oldLock = { name: pkg.name, version, packages: { '': oldPackage } };
  checkRelease(oldPackage, oldLock, changelog, undefined, `v${version}`);
});

test('npm probes the exact public version and reuses matching metadata', async () => {
  const request = async (url, options) => {
    assert.equal(url, `https://registry.npmjs.org/%40meshy-ai%2Fmeshy-mcp-server/${pkg.version}`);
    assert.equal(options.redirect, 'error');
    return Response.json(pkg);
  };
  assert.equal(await probeNpm(pkg, { request }), true);
});

test('only a 404 counts as absent and only missing versions are polled', async () => {
  const notFound = async () => new Response(null, { status: 404 });
  assert.equal(await probeNpm(pkg, { request: notFound }), false);
  assert.equal(await probeRegistry(manifest, { request: notFound, attempts: 2, pause: async () => {} }), false);

  for (const status of [302, 403, 429, 503]) {
    const request = async () => new Response(null, { status });
    await assert.rejects(probeNpm(pkg, { request }), new RegExp(`HTTP ${status}`));
  }
  await assert.rejects(probeNpm(pkg, { request: async () => { throw new Error('offline'); } }), /offline/);
  await assert.rejects(probeNpm(pkg, { request: async () => new Response('not JSON') }), SyntaxError);
  await assert.rejects(probeNpm(pkg, { request: async () => Response.json({ ...pkg, version: '0.0.1' }) }), /does not match/);
  await assert.rejects(probeNpm(pkg, { request: async () => Response.json({ ...pkg, mcpName: undefined }) }), /does not match/);

  let calls = 0;
  const request = async () => ++calls === 1 ? notFound() : Response.json(pkg);
  assert.equal(await probeNpm(pkg, { request, attempts: 2, pause: async () => {} }), true);
  assert.equal(calls, 2);
});

test('Registry readback requires the exact version, both entries and active status', async () => {
  const meta = { 'io.modelcontextprotocol.registry/official': { status: 'active' } };
  const request = async url => {
    assert.equal(url, `https://registry.modelcontextprotocol.io/v0.1/servers/ai.meshy%2Fmeshy-mcp/versions/${pkg.version}?include_deleted=true`);
    return Response.json({ server: manifest, _meta: meta });
  };
  assert.equal(await probeRegistry(manifest, { request }), true);

  const wrongPackage = structuredClone(manifest.packages[0]);
  wrongPackage.version = '0.0.1';
  for (const record of [
    { server: { ...manifest, version: '0.0.1' }, _meta: meta },
    { server: { ...manifest, remotes: [] }, _meta: meta },
    { server: { ...manifest, packages: [wrongPackage] }, _meta: meta },
    { server: manifest, _meta: { 'io.modelcontextprotocol.registry/official': { status: 'deleted' } } },
    manifest,
  ]) {
    await assert.rejects(probeRegistry(manifest, { request: async () => Response.json(record) }), /does not match/);
  }
});
