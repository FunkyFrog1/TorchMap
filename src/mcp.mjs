import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { agentQueries } from "./agent-queries.mjs";

const id = z.string().min(1);
const selector = {
  versionId: id.describe("Model card ID"),
  runId: id.optional().describe("Training run ID"),
  checkpointId: id.optional().describe("Exact checkpoint ID"),
};
const filters = {
  dataset: id.optional(),
  split: z.enum(["validation", "test"]).optional(),
  protocolId: id.optional(),
  weights: id
    .optional()
    .describe("Checkpoint weight variant, such as ema or raw"),
  step: z
    .number()
    .int()
    .nonnegative()
    .optional()
    .describe("Training step of the checkpoint"),
  metric: id.optional().describe("Exact recorded metric name"),
};
const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

async function main() {
  const queries = agentQueries(process.env.TENSORMAP_URL);
  const server = new McpServer({ name: "torchmap", version: "1.0.0" });

  function register(name, description, inputSchema, query) {
    server.registerTool(
      name,
      { description, inputSchema, annotations },
      async (args) => {
        const result = await query(args);
        return {
          content: [{ type: "text", text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
    );
  }

  register(
    "list_projects",
    "List TorchMap projects. Supply projectId to list the model cards in that project.",
    { projectId: id.optional() },
    queries.listProjects,
  );
  register(
    "get_lineage",
    "Get a model card, its upstream cards and edges, and the exact checkpoint that initialized each training run.",
    { projectId: id, versionId: selector.versionId },
    queries.getLineage,
  );
  register(
    "get_checkpoint_evaluations",
    "Find evaluations and metrics by model card, run, or checkpoint. Results are ordered by training step, newest first.",
    {
      projectId: id,
      ...selector,
      ...filters,
      limit: z.number().int().min(1).max(50).default(10),
    },
    queries.getEvaluations,
  );
  register(
    "compare_evaluations",
    "Compare the latest successful evaluations in each shared recorded dataset, split, protocol and weight variant. Use step or exact checkpoint IDs for a fixed-step comparison. Missing metadata and unmatched scopes are reported separately.",
    {
      projectId: id,
      left: z.object(selector),
      right: z.object(selector),
      ...filters,
      dataset: id,
    },
    queries.compare,
  );

  await server.connect(new StdioServerTransport());
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
