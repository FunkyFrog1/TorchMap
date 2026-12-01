import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { agentQueries } from "../src/agent-queries.mjs";
import { service } from "../src/server/http.mjs";
import { Projects } from "../src/server/projects.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const exec = promisify(execFile);

test("MCP traces a demo run and compares only matching registered evaluation scopes", async (t) => {
  const home = await mkdtemp(path.join(tmpdir(), "torchmap-mcp-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const store = new Projects(home);
  await store.initialize(
    path.join(home, "legacy.json"),
    path.join(root, "examples/demo.zh-CN.json"),
  );
  const server = service(store, path.join(root, "src"));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(
    () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  );
  const origin = "http://127.0.0.1:" + server.address().port;
  const { stdout } = await exec(
    process.execPath,
    [path.join(root, "examples/walkthrough.mjs")],
    {
      env: { ...process.env, TENSORMAP_URL: origin },
    },
  );
  const projectId = new URL(stdout.trim()).searchParams.get("project");
  const writes = [];
  server.on("request", (request) => {
    if (request.method !== "GET") writes.push(request.method);
  });
  const client = new Client({ name: "torchmap-test", version: "1" });
  t.after(() => client.close());
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.join(root, "src/mcp.mjs")],
      env: { ...process.env, TENSORMAP_URL: origin },
    }),
  );

  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map(({ name }) => name),
    [
      "list_projects",
      "get_lineage",
      "get_checkpoint_evaluations",
      "compare_evaluations",
    ],
  );
  assert.ok(tools.every(({ annotations }) => annotations.readOnlyHint));
  async function call(name, args = {}) {
    const result = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError, JSON.stringify(result.content));
    assert.deepEqual(
      result.structuredContent,
      JSON.parse(result.content[0].text),
    );
    return result.structuredContent;
  }

  const { projects } = await call("list_projects");
  assert.ok(projects.some((project) => project.projectId === projectId));
  const { cards } = await call("list_projects", { projectId });
  assert.deepEqual(
    cards.map(({ versionId }) => versionId),
    ["base", "hold"],
  );
  const lineage = await call("get_lineage", { projectId, versionId: "hold" });
  assert.equal(lineage.ancestors[0].versionId, "base");
  assert.equal(lineage.runs[0].initializedFrom.checkpointId, "base-40000-ema");
  const results = await call("get_checkpoint_evaluations", {
    projectId,
    versionId: "base",
    checkpointId: "base-40000-ema",
  });
  assert.equal(results.total, 1);
  assert.equal(results.evaluations[0].metrics.accuracy_fraction, 0.645);

  const query = {
    projectId,
    left: { versionId: "base" },
    right: { versionId: "hold" },
    dataset: "heldout-v1",
    step: 55000,
  };
  const comparison = await call("compare_evaluations", query);
  assert.equal(comparison.matched.length, 1);
  const { left, right, metrics } = comparison.matched[0];
  assert.equal(left.checkpoint.checkpointId, "base-55000-ema");
  assert.equal(right.checkpoint.checkpointId, "hold-55000-ema");
  assert.equal(right.split, "validation");
  assert.equal(new URL(right.url).hash, "#hold");
  assert.ok(Math.abs(metrics[0].rightMinusLeft - 0.02) < 1e-12);
  assert.deepEqual(writes, []);

  let sequence = 0;
  async function emit(type, fields) {
    const response = await fetch(origin + "/api/events?project=" + projectId, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        protocol: "tensormap/0.1",
        id: "mcp-test-" + ++sequence,
        type,
        ...fields,
      }),
    });
    assert.ok(response.ok, await response.text());
  }
  for (const [runId, split, protocolId] of [
    ["test-protocol", "test", "macro-v1"],
    ["new-protocol", "validation", "macro-v2"],
    ["legacy-protocol", undefined, "macro-v1"],
  ]) {
    await emit("run.created", {
      runId,
      kind: "eval",
      versionId: "hold",
      checkpointId: "hold-55000-ema",
      dataset: "heldout-v1",
      split,
      protocolId,
    });
    await emit("attempt.started", { runId, attempt: 1 });
    await emit("metric", {
      runId,
      attempt: 1,
      name: "accuracy_fraction",
      step: 32,
      value: 1,
    });
    await emit("attempt.ended", { runId, attempt: 1, status: "succeeded" });
  }
  const strict = await call("compare_evaluations", query);
  assert.equal(strict.matched.length, 1);
  assert.deepEqual(strict.rightOnly.map((row) => row.evaluationId).sort(), [
    "new-protocol",
    "test-protocol",
  ]);
  assert.deepEqual(strict.missingMetadata.right, ["legacy-protocol"]);

  const unmatched = await call("compare_evaluations", {
    ...query,
    split: "test",
  });
  assert.deepEqual(unmatched.matched, []);
});

test("MCP only accepts a loopback service origin", () => {
  for (const url of [
    "https://example.com",
    "http://127.0.0.1:18770/api",
    "http://user@localhost",
    "http://localhost?project=demo",
    "file:///tmp",
  ]) {
    assert.throws(() => agentQueries(url), /loopback/);
  }
});
