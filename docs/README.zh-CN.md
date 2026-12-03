# <img src="../src/web/assets/torchmap-logo.svg" alt="TorchMap" width="340">

[![最新版本](https://img.shields.io/github/v/tag/FunkyFrog1/TorchMap?label=version&color=216579)](https://github.com/FunkyFrog1/TorchMap/tags) [![MIT 许可证](https://img.shields.io/badge/license-MIT-557451)](../LICENSE)

**用 Map 管理你的模型。**

把每个模型版本做成一张卡片，用连线记下它从哪里来。想知道这版改了什么、怎么训练的、分数是哪份权重测出来的，打开卡片就能找到。

[快速开始](#快速开始) · [让 AI Agent 使用 TorchMap](#让-ai-agent-使用-torchmap) · [接入自己的实验](#接入自己的实验) · [English](../README.md)

![TorchMap 路线图展示基线、消融、微调和合并版本](assets/torchmap-readme-map.png)

路线图可以按日期或迭代代数排列。点选一张卡片就能追溯它的上游。 [查看布局切换动图](assets/torchmap-layouts.gif)

## 快速开始

需要 **Node.js 22 或更高版本**。

```sh
git clone https://github.com/FunkyFrog1/TorchMap.git
cd TorchMap
npm start
```

打开本地查看器，就能浏览内置的模型路线图。 [打开本地 TorchMap](http://127.0.0.1:18770)

想看看曲线和评测时，保留服务，在同一目录另开终端运行以下命令。

```sh
node examples/walkthrough.mjs
```

打开终端打印的地址。这个虚构项目包含基线、从 40K EMA 权重续训的分支，以及关联到各份 checkpoint 的评测结果。

## 从 Map 开始管理实验

1. **记录改动。** 创建模型卡片，连到上游，写下本次改了什么。同一配置换随机种子重复训练，可以登记在同一卡片下。
2. **比较曲线。** 双击卡片就能看当前版本和直接上游的训练曲线。回到路线图勾选更多卡片，可以比较其他分支。
3. **找到分数对应的权重。** 训练结束后补测 40K checkpoint，曲线仍然记在第 40,000 步。按数据集、评测协议和权重类型查看结果。

<details>
<summary>查看训练曲线和测试页截图</summary>

![训练页对比 40K 续训分支和上游版本](assets/torchmap-readme-training.png)

![测试页按 checkpoint 对比 Top-1 和 Macro F1](assets/torchmap-readme-test.png)

截图使用虚构的演示指标。

</details>

## 让 AI Agent 使用 TorchMap

本地只读 MCP 可以让 Agent 找到模型卡片、追溯初始化所用的 checkpoint，以及查询评测分数。对比按已登记的数据集、划分、评测协议和权重类型配对，结果附查看器链接。

[![Codex 配置](https://img.shields.io/badge/Codex-Setup-27665e)](#codex) [![Cursor 配置](https://img.shields.io/badge/Cursor-Setup-424952)](#cursor) [![在 VS Code 中安装 MCP](https://img.shields.io/badge/VS_Code-Install_MCP-0078d4)](https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522torchmap%2522%252C%2522type%2522%253A%2522stdio%2522%252C%2522command%2522%253A%2522node%2522%252C%2522args%2522%253A%255B%2522%2524%257Binput%253AtorchmapEntry%257D%2522%255D%252C%2522inputs%2522%253A%255B%257B%2522id%2522%253A%2522torchmapEntry%2522%252C%2522type%2522%253A%2522promptString%2522%252C%2522description%2522%253A%2522Absolute%2520path%2520to%2520TorchMap%252Fsrc%252Fmcp.mjs%2522%257D%255D%257D)

先在 TorchMap 仓库里运行 `npm ci` 并启动查看器。VS Code 按钮会打开安装确认页，首次启动 MCP 时输入本机 `TorchMap/src/mcp.mjs` 的绝对路径。

### Codex

将下方路径替换为本机入口文件的绝对路径。

```sh
codex mcp add torchmap -- node "/absolute/path/to/TorchMap/src/mcp.mjs"
```

### Cursor

在项目的 `.cursor/mcp.json` 中添加以下配置，并换成本机入口文件的绝对路径。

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

查看器使用其他本地回环地址或端口时，在 MCP 服务的环境变量中设置 `TENSORMAP_URL`。默认地址为 `http://127.0.0.1:18770`。

可以问 Agent：「Delayed decay 从哪份权重开始训练的？对比它和 Baseline 在 `heldout-v1` 上的 55K EMA 分数，把两张卡片的链接给我。」

## 接入自己的实验

- **已有实验目录。** 用 `node src/directory-server.mjs "/path/to/projects"` 打开共享目录。 [目录格式](protocol/directory-v1.zh-CN.md)
- **训练和评测脚本。** 用 `node src/cli.mjs help` 或参考示例，登记训练指标、权重和评测。自定义数据集通过 `"split": "test"` 或 `"split": "validation"` 决定显示在哪一页。 [事件协议](protocol/v0.1.zh-CN.md) · [可运行示例](../examples/walkthrough.mjs)
- **Codex Skill。** 把项目目录和训练输出路径交给 Skill，可以用自然语言登记新版本，或把评测报告挂到指定的 checkpoint。 [TorchMap Skill](../.agents/skills/torchmap/SKILL.md)

协议独立于训练框架，沿用 `tensormap/…` 标识和 `TENSORMAP_*` 环境变量。查看器默认监听本机回环地址，远程共享可使用 SSH 隧道。

**开发检查** · `npm ci` · `npm test` · `npx playwright install chromium` · `npm run test:ui`

[v0.6.1](https://github.com/FunkyFrog1/TorchMap/releases/tag/v0.6.1) · [反馈问题](https://github.com/FunkyFrog1/TorchMap/issues) · [MIT 许可证](../LICENSE)

## 贡献者

- [FunkyFrog1](https://github.com/FunkyFrog1)
- Codex 参与实现了本地 MCP 接入并编写了使用说明。 [@codex](https://github.com/codex)

[联系作者](mailto:zgx13025221026@163.com)
