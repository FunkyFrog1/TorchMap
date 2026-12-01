import { relatives } from "./core/graph.js";

export function agentQueries(address) {
  const base = new URL(address || "http://127.0.0.1:18770");
  if (
    !["http:", "https:"].includes(base.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(base.hostname) ||
    base.username ||
    base.password ||
    base.pathname !== "/" ||
    base.search ||
    base.hash
  ) {
    throw Error("TENSORMAP_URL must be a loopback HTTP(S) origin.");
  }

  async function read(route, params) {
    const url = new URL("/api/" + route, base);
    url.search = new URLSearchParams(params);
    let response;
    try {
      response = await fetch(url, {
        method: "GET",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw Error(
        "Cannot read TorchMap at " +
          base.origin +
          ". Check that the viewer is running.",
      );
    }
    if (!response.ok) {
      throw Error(
        "TorchMap returned HTTP " +
          response.status +
          " for " +
          route +
          ". Check your IDs.",
      );
    }
    return response.json();
  }

  function link(projectId, versionId, runId, view = "roadmap") {
    const url = new URL("/", base);
    url.searchParams.set("project", projectId);
    url.searchParams.set("view", view);
    if (runId) url.searchParams.set("run", runId);
    if (versionId) url.hash = versionId;
    return url.href;
  }

  const map = (projectId) => read("project", { project: projectId });
  const card = ({ id, title, date, summary, changes }) => ({
    versionId: id,
    title,
    date,
    summary,
    changes,
  });
  const checkpoint = (row) =>
    row && {
      checkpointId: row.id,
      versionId: row.versionId,
      runId: row.runId,
      step: row.step,
      weights: row.weights,
    };

  async function scope(projectId, versionIds, view) {
    const [project, response] = await Promise.all([
      map(projectId),
      read("monitor", [
        ["project", projectId],
        ["view", view],
        ...[...new Set(versionIds)].map((id) => ["version", id]),
      ]),
    ]);
    for (const id of versionIds) {
      if (!project.nodes.some((node) => node.id === id))
        throw Error("Unknown version: " + id);
    }
    return { project, ...response.full };
  }

  async function metrics(projectId, evaluation, name) {
    if (evaluation.status !== "succeeded") return {};
    const finals = new Map();
    const add = (points) => {
      for (const point of points) {
        if (
          point.attempt !== evaluation.attempt ||
          (name && point.name !== name)
        )
          continue;
        if (Number.isFinite(point.value)) finals.set(point.name, point.value);
      }
    };
    if (evaluation.finalMetrics) {
      add(evaluation.finalMetrics);
    } else {
      let after = 0;
      for (;;) {
        const page = await read("metrics", {
          project: projectId,
          run: evaluation.id,
          after,
        });
        add(page.items);
        if (!page.more) break;
        if (page.next <= after)
          throw Error("Invalid metrics cursor for " + evaluation.id);
        after = page.next;
      }
    }
    return Object.fromEntries(finals);
  }

  function evaluations(data, selection, filter) {
    const { versionId, runId, checkpointId } = selection;
    const training = data.runs.filter(
      (run) => run.kind === "train" && run.versionId === versionId,
    );
    const checkpoints = new Map(
      data.checkpoints
        .filter((row) => row.versionId === versionId)
        .map((row) => [row.id, row]),
    );
    const selectedCheckpoint = checkpoints.get(checkpointId);
    if (runId && !training.some((run) => run.id === runId))
      throw Error("Unknown training run: " + runId);
    if (
      checkpointId &&
      (!selectedCheckpoint || (runId && selectedCheckpoint.runId !== runId))
    ) {
      throw Error(
        "Checkpoint does not belong to the selected version and run: " +
          checkpointId,
      );
    }
    const rows = [];
    for (const run of data.runs) {
      if (run.kind !== "eval" || run.versionId !== versionId) continue;
      const source = checkpoints.get(run.checkpointId);
      if (
        !source ||
        (runId && source.runId !== runId) ||
        (checkpointId && source.id !== checkpointId)
      )
        continue;
      if (
        (filter.dataset && run.dataset !== filter.dataset) ||
        (filter.split && run.split !== filter.split) ||
        (filter.protocolId && run.protocolId !== filter.protocolId) ||
        (filter.weights && source.weights !== filter.weights) ||
        (filter.step !== undefined && source.step !== filter.step)
      )
        continue;
      rows.push({
        run,
        source,
        dataset: run.dataset || null,
        split: ["test", "validation"].includes(run.split) ? run.split : null,
        protocolId: run.protocolId || null,
        weights: source.weights || null,
      });
    }
    rows.sort(
      (a, b) =>
        b.source.step - a.source.step ||
        String(b.run.completedAt ?? b.run.updated ?? "").localeCompare(
          String(a.run.completedAt ?? a.run.updated ?? ""),
        ) ||
        a.run.id.localeCompare(b.run.id),
    );
    return { rows, training };
  }

  function evaluation(projectId, row) {
    return {
      evaluationId: row.run.id,
      status: row.run.status,
      dataset: row.dataset,
      split: row.split,
      protocolId: row.protocolId,
      checkpoint: checkpoint(row.source),
      url: link(
        projectId,
        row.source.versionId,
        row.source.runId,
        row.split ?? "validation",
      ),
    };
  }

  function byRecordedScope(projectId, rows) {
    const scopes = new Map(),
      missingMetadata = [];
    for (const row of rows) {
      if (row.run.status !== "succeeded") continue;
      const { dataset, split, protocolId, weights } = row;
      if (!dataset || !split || !protocolId || !weights) {
        missingMetadata.push(evaluation(projectId, row).evaluationId);
        continue;
      }
      const key = JSON.stringify([dataset, split, protocolId, weights]);
      if (!scopes.has(key)) scopes.set(key, row);
    }
    return { scopes, missingMetadata };
  }

  return {
    async listProjects({ projectId }) {
      if (projectId) {
        const project = await map(projectId);
        return {
          projectId,
          title: project.title,
          url: link(projectId),
          cards: project.nodes.map(({ id, title, date }) => ({
            versionId: id,
            title,
            date,
          })),
        };
      }
      const projects = await read("projects");
      return {
        projects: projects.map(({ id, title }) => ({
          projectId: id,
          title,
          url: link(id),
        })),
      };
    },

    async getLineage({ projectId, versionId }) {
      const { project, runs, checkpoints } = await scope(
        projectId,
        [versionId],
        "training",
      );
      const upstream = relatives(project.edges, versionId);
      const version = project.nodes.find((node) => node.id === versionId);
      return {
        card: card(version),
        url: link(projectId, versionId),
        ancestors: project.nodes
          .filter((node) => node.id !== versionId && upstream.has(node.id))
          .map(card),
        edges: project.edges.filter(
          (edge) => upstream.has(edge.from) && upstream.has(edge.to),
        ),
        runs: runs
          .filter((run) => run.kind === "train")
          .map((run) => ({
            runId: run.id,
            status: run.status,
            step: run.step,
            initializedFrom:
              checkpoint(
                checkpoints.find((row) => row.id === run.checkpointId),
              ) ?? null,
            url: link(projectId, versionId, run.id, "training"),
          })),
      };
    },

    async getEvaluations({ projectId, limit, ...filters }) {
      const data = await scope(projectId, [filters.versionId], "test");
      const { rows } = evaluations(data, filters, filters);
      return {
        total: rows.length,
        evaluations: await Promise.all(
          rows.slice(0, limit).map(async (row) => ({
            ...evaluation(projectId, row),
            metrics: await metrics(projectId, row.run, filters.metric),
          })),
        ),
      };
    },

    async compare({ projectId, left, right, ...filters }) {
      const data = await scope(
        projectId,
        [left.versionId, right.versionId],
        "test",
      );
      function select(side) {
        const { rows, training } = evaluations(data, side, filters);
        if (!side.runId && !side.checkpointId && training.length > 1) {
          throw Error(
            "Choose a runId or checkpointId for " +
              side.versionId +
              ": " +
              training.map((run) => run.id).join(", "),
          );
        }
        return byRecordedScope(projectId, rows);
      }
      const a = select(left),
        b = select(right);
      const comparison = {
        matched: [],
        leftOnly: [],
        rightOnly: [],
        missingMetadata: { left: a.missingMetadata, right: b.missingMetadata },
      };
      for (const [key, before] of a.scopes) {
        const after = b.scopes.get(key);
        const leftEvaluation = evaluation(projectId, before);
        if (!after) {
          comparison.leftOnly.push(leftEvaluation);
          continue;
        }
        const [beforeMetrics, afterMetrics] = await Promise.all([
          metrics(projectId, before.run, filters.metric),
          metrics(projectId, after.run, filters.metric),
        ]);
        comparison.matched.push({
          left: leftEvaluation,
          right: evaluation(projectId, after),
          metrics: Object.keys(beforeMetrics)
            .filter((name) => Object.hasOwn(afterMetrics, name))
            .map((name) => ({
              name,
              left: beforeMetrics[name],
              right: afterMetrics[name],
              rightMinusLeft: afterMetrics[name] - beforeMetrics[name],
            })),
        });
      }
      for (const [key, row] of b.scopes) {
        if (!a.scopes.has(key))
          comparison.rightOnly.push(evaluation(projectId, row));
      }
      return comparison;
    },
  };
}
