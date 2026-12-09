import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// The stop-date notice: in the server instructions, on stderr at startup, at the end of the first
// tool result of a session and of every error result. Runs the built server over stdio against a
// local fake API that answers the balance and refuses everything else.

const SERVER = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const NOTICE = /^Note: this local Meshy server stops working on 2027-03-15\. Switch to the hosted server, https:\/\/mcp\.meshy\.ai\/mcp: https:\/\/docs\.meshy\.ai\/en\/api\/remote-mcp#move-from-local$/;

async function startFakeApi() {
  const api = createServer((req, res) => {
    const ok = req.url === "/openapi/v1/balance";
    res.writeHead(ok ? 200 : 404, { "Content-Type": "application/json" });
    res.end(JSON.stringify(ok ? { balance: 123 } : { message: "Not found" }));
  });
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  return { url: `http://127.0.0.1:${api.address().port}`, close: () => api.close() };
}

function startServer(env) {
  const child = spawn(process.execPath, [SERVER], {
    env: { ...process.env, MESHY_CLIENT: "", ...env },
    stdio: ["pipe", "pipe", "pipe"],
  });
  const pending = new Map();
  let nextId = 1;
  let buffer = "";
  let stderr = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    let newline;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      const message = JSON.parse(line);
      pending.get(message.id)?.resolve(message);
      pending.delete(message.id);
    }
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => (stderr += chunk));
  child.on("exit", (code) => {
    for (const { reject } of pending.values()) reject(new Error(`server exited with code ${code}`));
    pending.clear();
  });
  const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
  const request = (method, params) => {
    const id = nextId++;
    send({ jsonrpc: "2.0", id, method, params });
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  };
  return {
    async initialize() {
      const response = await request("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "stop-notice-test", version: "0.0.0" },
      });
      send({ jsonrpc: "2.0", method: "notifications/initialized" });
      return response.result;
    },
    listTools: async () => (await request("tools/list", {})).result.tools,
    callTool: async (name, args) => (await request("tools/call", { name, arguments: args })).result,
    stderr: () => stderr,
    stop: () => child.kill(),
  };
}

const texts = (result) => result.content.filter((block) => block.type === "text").map((block) => block.text);

test("the first tool result of a session ends with the notice, the second does not", async () => {
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    const first = await server.callTool("meshy_check_balance", { response_format: "json" });
    assert.notEqual(first.isError, true, JSON.stringify(first));
    const [body, notice] = texts(first);
    assert.match(notice, NOTICE);
    assert.equal(JSON.parse(body).balance, 123, "a JSON result still parses: the notice is its own block");
    assert.match(first.structuredContent.notice, NOTICE);
    assert.equal(first.structuredContent.balance, 123);

    const second = await server.callTool("meshy_check_balance", {});
    assert.notEqual(second.isError, true, JSON.stringify(second));
    assert.equal(texts(second).length, 1);
    assert.doesNotMatch(texts(second)[0], /2027-03-15/);
    assert.equal("notice" in second.structuredContent, false);
  } finally {
    server.stop();
    api.close();
  }
});

test("every error result ends with the notice, the tool's own and the SDK's", async () => {
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    await server.callTool("meshy_check_balance", {});
    for (const [name, args] of [
      ["meshy_get_task_status", { task_id: "missing", task_type: "text-to-3d", wait: false }],
      ["meshy_get_task_status", {}],
      ["meshy_get_task_status", { task_id: "missing", task_type: "text-to-3d", wait: false }],
    ]) {
      const result = await server.callTool(name, args);
      assert.equal(result.isError, true, JSON.stringify(result));
      const blocks = texts(result);
      assert.doesNotMatch(blocks[0], /2027-03-15/, "the error itself comes first");
      assert.match(blocks.at(-1), NOTICE);
    }
  } finally {
    server.stop();
    api.close();
  }
});

test("the instructions give the stop date right after their one-line summary, and so does stderr", async () => {
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    const { instructions } = await server.initialize();
    const [summary, stop] = instructions.trim().split("\n\n");
    assert.match(summary, /^Meshy AI: generate 3D models/);
    assert.match(stop, /^This local server \(`@meshy-ai\/meshy-mcp-server`\) stops working on March 15, 2027/);
    assert.match(stop, /`https:\/\/mcp\.meshy\.ai\/mcp`/);
    assert.match(stop, /https:\/\/docs\.meshy\.ai\/en\/api\/remote-mcp#move-from-local$/);
    for (const command of ["`npm install -g meshy-cli`", "`meshy print`", "`meshy uv-unwrap`", "`meshy download`"]) {
      assert.ok(stop.includes(command), command);
    }
    assert.ok(instructions.indexOf(stop) < instructions.indexOf("# Workflow Guide"));
    assert.ok(server.stderr().split("\n").some((line) => NOTICE.test(line)), server.stderr());
  } finally {
    server.stop();
    api.close();
  }
});

test("every output schema declares notice, so a client that checks structuredContent accepts it", async () => {
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    const withSchema = (await server.listTools()).filter((tool) => tool.outputSchema);
    assert.ok(withSchema.length > 0);
    for (const tool of withSchema) {
      assert.equal(tool.outputSchema.properties.notice?.type, "string", tool.name);
      assert.equal(tool.outputSchema.required?.includes("notice") ?? false, false, tool.name);
    }
  } finally {
    server.stop();
    api.close();
  }
});

test("a tool the hosted server lacks names its Meshy CLI command under the notice; a hosted one does not", async () => {
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    const usage = await server.callTool("meshy_list_usage", {});
    assert.equal(usage.isError, true, JSON.stringify(usage));
    const [notice, cli] = texts(usage).at(-1).split("\n");
    assert.match(notice, NOTICE);
    assert.equal(
      cli,
      "After the switch, `meshy usage tasks list` in the Meshy CLI (`npm install -g meshy-cli`) does what meshy_list_usage does.",
    );

    const status = await server.callTool("meshy_get_task_status", { task_id: "missing", task_type: "text-to-3d", wait: false });
    assert.equal(status.isError, true, JSON.stringify(status));
    assert.match(texts(status).at(-1), NOTICE, "no CLI line for a tool the hosted server has");
  } finally {
    server.stop();
    api.close();
  }
});

test("every tool CLI_COMMANDS names is one this server registers", async () => {
  const { CLI_COMMANDS } = await import("../dist/stop-notice.js");
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    const names = new Set((await server.listTools()).map((tool) => tool.name));
    for (const tool of Object.keys(CLI_COMMANDS)) assert.ok(names.has(tool), tool);
  } finally {
    server.stop();
    api.close();
  }
});
