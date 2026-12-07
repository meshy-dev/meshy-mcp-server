import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv';

const schemaUrl = 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json';
const schemaSha256 = '3fba09590c99f61735d234822279f4223fab9e300c0a81e81c91ab62a4114de0';
const manifest = JSON.parse(readFileSync(process.argv[2] ?? 'server.json', 'utf8'));
assert.equal(manifest.$schema, schemaUrl, 'Unexpected MCP Registry schema');

const response = await fetch(schemaUrl, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
assert.equal(response.status, 200, 'Could not download the MCP Registry schema');
const bytes = Buffer.from(await response.arrayBuffer());
assert.equal(createHash('sha256').update(bytes).digest('hex'), schemaSha256, 'MCP Registry schema checksum mismatch');
const validate = new AjvJsonSchemaValidator().getValidator(JSON.parse(bytes));
const result = validate(manifest);
assert.ok(result.valid, result.errorMessage);
console.log('server.json matches the MCP Registry schema');
