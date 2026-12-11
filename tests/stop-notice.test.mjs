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
// With STOP_NOTICE_ON "every" (from 2027-02-15) a later success carries the notice too.
const { STOP_NOTICE_ON } = await import("../dist/stop-notice.js");
const NOTICE = /^Note: this local Meshy server stops working on 2027-03-15\. Switch to the hosted server, https:\/\/mcp\.meshy\.ai\/mcp \(https:\/\/mcp\.meshy\.cn\/mcp in China\): https:\/\/docs\.meshy\.ai\/en\/api\/remote-mcp#move-from-local$/;

// A success after the session's first result: no notice, or with STOP_NOTICE_ON "every" the notice.
function assertLaterSuccess(result, message) {
  assert.notEqual(result.isError, true, JSON.stringify(result));
  if (STOP_NOTICE_ON === "every") {
    assert.match(texts(result).at(-1), NOTICE, message);
    assert.match(result.structuredContent.notice, NOTICE, message);
  } else {
    assert.equal(texts(result).length, 1, message);
    assert.equal("notice" in result.structuredContent, false, message);
  }
}

// A text-to-3d task this fake API knows, answered as CANCELED.
const CANCELED_TASK = "canceled-task";

// Answers /balance and the CANCELED_TASK with 200, everything else with 404. With holdBalance,
// /balance answers wait until releaseBalance() is called.
async function startFakeApi({ holdBalance = false } = {}) {
  let held = holdBalance ? [] : null;
  const api = createServer((req, res) => {
    const ok = req.url === "/openapi/v1/balance";
    const canceled = req.url === `/openapi/v2/text-to-3d/${CANCELED_TASK}`;
    const answer = () => {
      res.writeHead(ok || canceled ? 200 : 404, { "Content-Type": "application/json" });
      const body = ok ? { balance: 123 } : canceled ? { id: CANCELED_TASK, status: "CANCELED", progress: 0 } : { message: "Not found" };
      res.end(JSON.stringify(body));
    };
    if (ok && held) held.push(answer);
    else answer();
  });
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  const releaseBalance = () => {
    const waiting = held ?? [];
    held = null;
    for (const answer of waiting) answer();
  };
  return { url: `http://127.0.0.1:${api.address().port}`, close: () => api.close(), releaseBalance };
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

test("the first tool result of a session ends with the notice; the second has it only with STOP_NOTICE_ON \"every\"", async () => {
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    const first = await server.callTool("meshy_check_balance", {});
    assert.notEqual(first.isError, true, JSON.stringify(first));
    assert.equal(texts(first).length, 2);
    assert.doesNotMatch(texts(first)[0], /2027-03-15/, "the result itself comes first");
    assert.match(texts(first)[1], NOTICE);
    assert.match(first.structuredContent.notice, NOTICE);
    assert.equal(first.structuredContent.balance, 123);

    const second = await server.callTool("meshy_check_balance", {});
    assertLaterSuccess(second);
    assert.doesNotMatch(texts(second)[0], /2027-03-15/);
  } finally {
    server.stop();
    api.close();
  }
});

test("a response_format json result stays one JSON document; the notice goes in structuredContent and the next text result", async () => {
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    const json = await server.callTool("meshy_check_balance", { response_format: "json" });
    assert.notEqual(json.isError, true, JSON.stringify(json));
    // A client that joins the text blocks still gets JSON.
    assert.equal(JSON.parse(texts(json).join("\n")).balance, 123);
    assert.match(json.structuredContent.notice, NOTICE);
    assert.equal(json.structuredContent.balance, 123);

    // No text block showed it yet, so the next text result does.
    const markdown = await server.callTool("meshy_check_balance", {});
    assert.notEqual(markdown.isError, true, JSON.stringify(markdown));
    assert.match(texts(markdown).at(-1), NOTICE);

    const again = await server.callTool("meshy_check_balance", { response_format: "json" });
    assert.equal(JSON.parse(texts(again).join("\n")).balance, 123);
    if (STOP_NOTICE_ON === "every") assert.match(again.structuredContent.notice, NOTICE);
    else assert.equal("notice" in again.structuredContent, false);
  } finally {
    server.stop();
    api.close();
  }
});

test("a call that asked for JSON but got Markdown back still ends with the notice as text", async () => {
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    // A canceled task's status is a Markdown summary, whatever response_format asks.
    const status = await server.callTool("meshy_get_task_status", { task_id: CANCELED_TASK, task_type: "text-to-3d", response_format: "json" });
    assert.notEqual(status.isError, true, JSON.stringify(status));
    assert.match(texts(status)[0], /^# Task Canceled/);
    assert.match(texts(status).at(-1), NOTICE);
    assert.match(status.structuredContent.notice, NOTICE);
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
      "After the switch, the Meshy CLI (`npm install -g meshy-cli`) covers meshy_list_usage: `meshy usage tasks list`.",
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

test("a session whose first result is an error has had its notice: a later success follows STOP_NOTICE_ON", async () => {
  const api = await startFakeApi();
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    const error = await server.callTool("meshy_get_task_status", { task_id: "missing", task_type: "text-to-3d", wait: false });
    assert.equal(error.isError, true, JSON.stringify(error));
    assert.match(texts(error).at(-1), NOTICE);
    const balance = await server.callTool("meshy_check_balance", {});
    assertLaterSuccess(balance);
  } finally {
    server.stop();
    api.close();
  }
});

test("calls answered out of order: the CLI line goes with the call it answers", async () => {
  const api = await startFakeApi({ holdBalance: true });
  const server = startServer({ MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url });
  try {
    await server.initialize();
    // The balance is asked first and answered last: the fake API holds it until the usage error,
    // the session's first result, is back.
    const pendingBalance = server.callTool("meshy_check_balance", {});
    const usage = await server.callTool("meshy_list_usage", {});
    api.releaseBalance();
    const balance = await pendingBalance;
    assert.equal(usage.isError, true, JSON.stringify(usage));
    assert.match(texts(usage).at(-1), /covers meshy_list_usage: `meshy usage tasks list`\.$/);
    assertLaterSuccess(balance, "the notice went with the usage error, which came first");
    assert.doesNotMatch(texts(balance).at(-1), /covers/, "the CLI line went with the usage error");
  } finally {
    server.stop();
    api.close();
  }
});

async function freePort() {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  probe.close();
  await once(probe, "close");
  return port;
}

test("over HTTP, which keeps no sessions, every tool result carries the notice", async () => {
  const api = await startFakeApi();
  const port = await freePort();
  const child = spawn(process.execPath, [SERVER], {
    env: { ...process.env, MESHY_CLIENT: "", TRANSPORT: "http", PORT: String(port), MESHY_API_KEY: "msy_dummy", MESHY_API_HOST: api.url },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let log = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => (log += chunk));
  const url = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; ; i++) {
      try {
        if ((await fetch(`${url}/health`)).ok) break;
      } catch {
        if (i > 100 || child.exitCode !== null) throw new Error(`HTTP server did not start:\n${log}`);
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    const postBody = async (body) => {
      const res = await fetch(`${url}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
        body: JSON.stringify(body),
      });
      return res.json();
    };
    const post = (id, method, params) => postBody({ jsonrpc: "2.0", id, method, params });
    await post(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "stop-notice-test", version: "0.0.0" } });
    for (const id of [2, 3]) {
      const { result } = await post(id, "tools/call", { name: "meshy_check_balance", arguments: {} });
      assert.notEqual(result.isError, true, JSON.stringify(result));
      assert.match(texts(result).at(-1), NOTICE, `call ${id}`);
      assert.match(result.structuredContent.notice, NOTICE, `call ${id}`);
    }
    // A JSON call over HTTP stays one JSON document too.
    const { result: json } = await post(6, "tools/call", { name: "meshy_check_balance", arguments: { response_format: "json" } });
    assert.equal(JSON.parse(texts(json).join("\n")).balance, 123);
    assert.match(json.structuredContent.notice, NOTICE);
    // Two calls in one POST (a batch, which protocol 2025-03-26 allows) share a transport.
    const call = (id) => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "meshy_check_balance", arguments: {} } });
    const batch = await postBody([call(4), call(5)]);
    assert.equal(batch.length, 2, JSON.stringify(batch));
    for (const { id, result } of batch) {
      assert.notEqual(result.isError, true, JSON.stringify(result));
      assert.match(texts(result).at(-1), NOTICE, `batched call ${id}`);
      assert.match(result.structuredContent.notice, NOTICE, `batched call ${id}`);
    }
  } finally {
    child.kill();
    api.close();
  }
});
