# TorchMap

**A local dashboard for model versions, training curves, and checkpoint evaluations.**

See which model a run started from, what changed, and which checkpoint produced its score. 把模型分支、训练曲线和测试结果放在同一张路线图上。

[Quick start](#quick-start) · [简体中文](README.zh-CN.md) · [Connect your runs](#connect-your-runs) · [Codex skill](.agents/skills/torchmap/SKILL.md)

![TorchMap roadmap showing a baseline, ablations, fine-tunes, and merged experiments](docs/assets/torchmap-readme-map.png)

The roadmap groups versions by date or generation. Select a card to trace its ancestors. [See both layouts in motion](docs/assets/torchmap-layouts.gif)

## Quick start

Requires **Node.js 22 or later**.

```sh
git clone https://github.com/FunkyFrog1/TorchMap.git
cd TorchMap
npm start
```

Open the local viewer and try the built-in model roadmap. On Windows, you can also double-click `start.cmd` to launch the viewer. [Open TorchMap locally](http://127.0.0.1:18770)

To try training and evaluation together, keep the viewer running and open a second terminal in the same folder.

```sh
node examples/walkthrough.mjs
```

Open the URL printed by the script. This fictional project includes a baseline, a run continued from a 40K EMA checkpoint, and evaluations linked to specific checkpoints.

## Follow an experiment

1. **Record the change.** Add a model card, link its upstream versions, and describe what changed. Repeats with a different seed can share a card as separate runs.
2. **Compare training.** Double-click a card to see its curves alongside its direct parent. Select more cards on the roadmap to compare other branches.
3. **Find the checkpoint behind a score.** A late test of a 40K checkpoint still appears at step 40,000. Each result carries its dataset, protocol, and weight variant.

<details>
<summary>See training curves and test results</summary>

![Training view comparing a fine-tune from 40K with its parent](docs/assets/torchmap-readme-training.png)

![Test view comparing Top-1 accuracy and Macro F1 by training checkpoint](docs/assets/torchmap-readme-test.png)

Screenshots use fictional metrics.

</details>

## Connect your runs

- **Existing experiment files.** Point the directory viewer at your shared project folder with `node src/directory-server.mjs "/path/to/projects"`. [Directory format](docs/protocol/directory-v1.zh-CN.md)
- **Training and evaluation scripts.** Use `node src/cli.mjs help` or adapt the example to report metrics, register weights, and attach results. Set `"split": "test"` or `"split": "validation"` explicitly for custom datasets. [Event protocol](docs/protocol/v0.1.zh-CN.md) · [Runnable example](examples/walkthrough.mjs)
- **Codex.** Give the included skill your project folder and output paths, then ask it to register a version or attach a report to a checkpoint. [Portable skill](skills/torchmap/)

The protocol is framework-independent and retains the `tensormap/…` identifiers and `TENSORMAP_*` environment variables. The viewer binds to loopback. Use an SSH tunnel for shared access.

**Development** · `npm ci` · `npm test` · `npx playwright install chromium` · `npm run test:ui`

[v0.6.0](https://github.com/FunkyFrog1/TorchMap/tree/v0.6.0) · [Report an issue](https://github.com/FunkyFrog1/TorchMap/issues) · [MIT license](LICENSE)

[Contact the maintainer](mailto:zgx13025221026@163.com)
