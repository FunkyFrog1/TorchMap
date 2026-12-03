# <img src="src/web/assets/torchmap-logo.svg" alt="TorchMap" width="340">

[![Latest tag](https://img.shields.io/github/v/tag/FunkyFrog1/TorchMap?label=version&color=216579)](https://github.com/FunkyFrog1/TorchMap/tags) [![MIT license](https://img.shields.io/badge/license-MIT-557451)](LICENSE)

**Manage your models on a map.**

Give each model version a card. Connect cards to show what came from where, then open any card to find what changed, how it trained, and which checkpoint earned each score.

[Quick start](#quick-start) · [Use it from AI agents](#use-torchmap-from-ai-agents) · [Connect your runs](#connect-your-runs) · [简体中文](docs/README.zh-CN.md)

![TorchMap roadmap showing a baseline, ablations, fine-tunes, and merged experiments](docs/assets/torchmap-readme-map.png)

The roadmap groups versions by date or generation. Select a card to trace its ancestors. [See both layouts in motion](docs/assets/torchmap-layouts.gif)

## Quick start

Requires **Node.js 22 or later**.

```sh
git clone https://github.com/FunkyFrog1/TorchMap.git
cd TorchMap
npm start
```

Open the local viewer and try the built-in model roadmap. [Open TorchMap locally](http://127.0.0.1:18770)

To try training and evaluation together, keep the viewer running and open a second terminal in the same folder.

```sh
node examples/walkthrough.mjs
```

Open the URL printed by the script. This fictional project includes a baseline, a run continued from a 40K EMA checkpoint, and evaluations linked to specific checkpoints.

## Work from the map

1. **Record the change.** Add a model card, link its upstream versions, and describe what changed. Repeats with a different seed can share a card as separate runs.
2. **Compare training.** Double-click a card to see its curves alongside its direct parent. Select more cards on the roadmap to compare other branches.
3. **Find the checkpoint behind a score.** A late test of a 40K checkpoint still appears at step 40,000. Each result carries its dataset, protocol, and weight variant.

<details>
<summary>See training curves and test results</summary>

![Training view comparing a fine-tune from 40K with its parent](docs/assets/torchmap-readme-training.png)

![Test view comparing Top-1 accuracy and Macro F1 by training checkpoint](docs/assets/torchmap-readme-test.png)

Screenshots use fictional metrics.

</details>

## Use TorchMap from AI agents

The local, read-only MCP server lets an agent find model cards, trace their lineage to an exact starting checkpoint, and look up checkpoint scores. Comparisons use the recorded dataset, split, protocol, and weight variant, and return links back to the viewer.

[![Configure Codex](https://img.shields.io/badge/Codex-Setup-27665e)](#codex) [![Configure Cursor](https://img.shields.io/badge/Cursor-Setup-424952)](#cursor) [![Install MCP in VS Code](https://img.shields.io/badge/VS_Code-Install_MCP-0078d4)](https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522torchmap%2522%252C%2522type%2522%253A%2522stdio%2522%252C%2522command%2522%253A%2522node%2522%252C%2522args%2522%253A%255B%2522%2524%257Binput%253AtorchmapEntry%257D%2522%255D%252C%2522inputs%2522%253A%255B%257B%2522id%2522%253A%2522torchmapEntry%2522%252C%2522type%2522%253A%2522promptString%2522%252C%2522description%2522%253A%2522Absolute%2520path%2520to%2520TorchMap%252Fsrc%252Fmcp.mjs%2522%257D%255D%257D)

Run `npm ci` in your TorchMap checkout and start the viewer. The VS Code button opens the install dialog. When first starting the server, enter the absolute path to your local `TorchMap/src/mcp.mjs`.

### Codex

Replace the path below with the absolute path to your local entry point.

```sh
codex mcp add torchmap -- node "/absolute/path/to/TorchMap/src/mcp.mjs"
```

### Cursor

Add this entry to your project’s `.cursor/mcp.json` and replace the path with the absolute path to your local entry point.

```json
{
  "mcpServers": {
    "torchmap": {
      "command": "node",
      "args": ["/absolute/path/to/TorchMap/src/mcp.mjs"]
    }
  }
}
```

Set `TENSORMAP_URL` in the server environment if your viewer uses a different loopback address or port. The default is `http://127.0.0.1:18770`.

Try asking, “Which checkpoint did Delayed decay start from? Compare its 55K EMA score with Baseline on `heldout-v1`, and link both cards.”

## Connect your runs

- **Existing experiment files.** Point the directory viewer at your shared project folder with `node src/directory-server.mjs "/path/to/projects"`. [Directory format](docs/protocol/directory-v1.zh-CN.md)
- **Training and evaluation scripts.** Use `node src/cli.mjs help` or adapt the example to report metrics, register weights, and attach results. Set `"split": "test"` or `"split": "validation"` explicitly for custom datasets. [Event protocol](docs/protocol/v0.1.zh-CN.md) · [Runnable example](examples/walkthrough.mjs)
- **Codex skill.** Give the included skill your project folder and output paths to register a version or attach a report to a checkpoint. [TorchMap skill](.agents/skills/torchmap/SKILL.md)

The protocol is framework-independent and retains the `tensormap/…` identifiers and `TENSORMAP_*` environment variables. The viewer binds to loopback. Use an SSH tunnel for shared access.

**Development** · `npm ci` · `npm test` · `npx playwright install chromium` · `npm run test:ui`

[v0.6.1](https://github.com/FunkyFrog1/TorchMap/releases/tag/v0.6.1) · [Report an issue](https://github.com/FunkyFrog1/TorchMap/issues) · [MIT license](LICENSE)

## Contributors

- [FunkyFrog1](https://github.com/FunkyFrog1)
- Codex contributed the local MCP integration and its documentation. [@codex](https://github.com/codex)

[Contact the maintainer](mailto:zgx13025221026@163.com)
