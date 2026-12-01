# TorchMap

**用一张路线图管理模型版本、训练曲线和评测结果。**

这个版本从哪条分支来、改了什么、表里的分数究竟是哪份权重测出来的，都能从同一张模型卡查到。

[快速开始](#快速开始) · [接入自己的实验](#接入自己的实验) · [Codex Skill](.agents/skills/torchmap/SKILL.md) · [English](README.md)

![TorchMap 路线图展示基线、消融、微调和合并版本](docs/assets/torchmap-readme-map.png)

路线图可以按日期或迭代代数排列。点选一张卡片就能追溯它的上游。 [查看布局切换动图](docs/assets/torchmap-layouts.gif)

## 快速开始

需要 **Node.js 22 或更高版本**。

```sh
git clone https://github.com/FunkyFrog1/TorchMap.git
cd TorchMap
npm start
```

打开本地查看器，就能浏览内置的模型路线图。Windows 用户也可以双击 `start.cmd` 启动。 [打开本地 TorchMap](http://127.0.0.1:18770)

想看看曲线和评测时，保留服务，在同一目录另开终端运行以下命令。

```sh
node examples/walkthrough.mjs
```

打开终端打印的地址。这个虚构项目包含基线、从 40K EMA 权重续训的分支，以及关联到各份 checkpoint 的评测结果。

## 看懂一次模型迭代

1. **记录改动。** 创建模型卡片，连到上游，写下本次改了什么。同一配置换随机种子重复训练，可以登记在同一卡片下。
2. **比较曲线。** 双击卡片就能看当前版本和直接上游的训练曲线。回到路线图勾选更多卡片，可以比较其他分支。
3. **找到分数对应的权重。** 训练结束后补测 40K checkpoint，曲线仍然记在第 40,000 步。按数据集、评测协议和权重类型查看结果。

<details>
<summary>查看训练曲线和测试页截图</summary>

![训练页对比 40K 续训分支和上游版本](docs/assets/torchmap-readme-training.png)

![测试页按 checkpoint 对比 Top-1 和 Macro F1](docs/assets/torchmap-readme-test.png)

截图使用虚构的演示指标。

</details>

## 接入自己的实验

- **已有实验目录。** 用 `node src/directory-server.mjs "/path/to/projects"` 打开共享目录。 [目录格式](docs/protocol/directory-v1.zh-CN.md)
- **训练和评测脚本。** 用 `node src/cli.mjs help` 或参考示例，登记训练指标、权重和评测。自定义数据集通过 `"split": "test"` 或 `"split": "validation"` 决定显示在哪一页。 [事件协议](docs/protocol/v0.1.zh-CN.md) · [可运行示例](examples/walkthrough.mjs)
- **Codex。** 把项目目录和训练输出路径交给内置 Skill，可以用自然语言登记新版本，或把评测报告挂到指定的 checkpoint。 [独立 Skill](skills/torchmap/)

协议独立于训练框架，沿用 `tensormap/…` 标识和 `TENSORMAP_*` 环境变量。查看器默认监听本机回环地址，远程共享可使用 SSH 隧道。

**开发检查** · `npm ci` · `npm test` · `npx playwright install chromium` · `npm run test:ui`

[v0.6.0](https://github.com/FunkyFrog1/TorchMap/tree/v0.6.0) · [反馈问题](https://github.com/FunkyFrog1/TorchMap/issues) · [MIT 许可证](LICENSE)

[联系作者](mailto:zgx13025221026@163.com)
