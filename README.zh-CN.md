<p align="center">
  <img src="docs/assets/bizpilot-workspace.svg" alt="商拓副驾工作台示意图，左侧为商拓工具，右侧为目标简报和对话框" width="920">
</p>

<h1 align="center">商拓副驾 · BizPilot</h1>

<p align="center">
  面向本地生活销售的商拓工作台。<br>进店前看清经营情况，离店后整理下一步，月底用核销数据复盘。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.10%2B-326690?style=flat-square&amp;logo=python&amp;logoColor=white" alt="Python 3.10+">
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&amp;logo=node.js&amp;logoColor=white" alt="Node.js 22+">
  <img src="https://img.shields.io/badge/local--first-SQLite-168f91?style=flat-square&amp;logo=sqlite&amp;logoColor=white" alt="Local-first SQLite">
  <img src="https://img.shields.io/badge/Pyodide-0.27.7-575b57?style=flat-square" alt="Pyodide 0.27.7">
  <a href="https://github.com/shangjing123/bizpilot/actions/workflows/ci.yml"><img src="https://github.com/shangjing123/bizpilot/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <a href="https://shangjing123.github.io/bizpilot/app/"><strong>在线体验</strong></a>
  ·
  <a href="#五分钟安装"><strong>五分钟安装</strong></a>
  ·
  <a href="https://github.com/shangjing123/bizpilot/issues"><strong>反馈问题</strong></a>
</p>

> [!NOTE]
> [English](README.md) · [产品介绍](https://shangjing123.github.io/bizpilot/) · [直接看进店卡](https://shangjing123.github.io/bizpilot/app/?view=card&id=M008)
>
> 24 家仿真门店、两周经营数据，打开就能用。先问一句「M014 本周核销了多少单？」就能查到最近一周核销了 48 单。查询、计算和练习都不需要 API Key。

> [!IMPORTANT]
> **用自己的模型才会消耗个人额度。** 只在[专用设置页](https://shangjing123.github.io/bizpilot/app/?view=connection)填写 API Key。点击「用我的 API 提问」后，问题、简短的上轮对话及勾选的仿真资料会直接发给所选服务商。建议使用低额度测试密钥和虚构资料。

## 商拓副驾是什么？

一家店的套餐已经卖出一单，核销还是零。进店第一句话该聊什么？打开 M008 的进店攻防卡，先和老板核对可预约时段，看看顾客能不能顺利到店，再决定是否需要拉新。

工作台用 Python 和 SQLite 查数据、算指标、检查规则。浏览器通过 Pyodide 在本机执行这些步骤。需要分析老板的顾虑或改写话术时，可以单独接入大模型。公开版没有共享模型账号，不连接真实客户库和办公系统。

## 五个组件

| 组件 | 日常用途 | 工具 |
| --- | --- | --- |
| [进店攻防卡](docs/app/merchant_data/battlecard.py) | 核对经营阶段、套餐价格和订单，准备开场白。 | `card` |
| [拜访跟进](docs/app/merchant_data/visits.py) | 按门店拆分拜访笔记，提取进展和下一步。 | `visit` |
| [准入与陪练](docs/app/merchant_data/compliance.py) | 预审团购文案，模拟与老板的对话。 | `compliance` · `roleplay` |
| [KPI 雷达](docs/app/merchant_data/radar.py) | 测算动销和核销缺口，排出跟进顺序。 | `radar` · `plan` |
| [商拓工作台](docs/app/merchant_data/pilot.py) | 识别要做的事，调用工具并展示结果。 | [网页](docs/app/) · [命令行](bizpilot.py) |

前四个组件使用同一套[数据库结构](docs/app/merchant_data/schema.sql)。[任务分发程序](docs/app/merchant_data/dispatch.mjs)识别中文问题。符合条件的门店不足两家时，只推荐有数据支持的门店。

## 在线体验与本地安装

| 功能 | 在线体验 | 本地安装 |
| --- | --- | --- |
| 进店卡、拜访草稿、陪练、KPI | 浏览器 | 浏览器 |
| 数据来源 | 公开仿真样例 | 默认使用同一份样例 |
| 无密钥查询和计算 | 支持 | 支持 |
| 选用大模型 | 当前网页填写 | 网页填写或单独配置命令行 |
| 运行命令和自动测试 | 不提供 | 支持 |
| 修改门店记录 | 只读 | 网页和命令行只读 |

## 环境要求

| 软件 | 版本 | 何时需要 |
| --- | --- | --- |
| 浏览器 | 支持 WebAssembly 的新版 Chrome、Edge、Firefox 或 Safari | 打开网页 |
| Git | 2.x | 下载仓库 |
| Python | 3.10 及以上，含 SQLite | 本地启动、命令行、Python 测试 |
| Node.js | 22 及以上 | 构建和测试 JavaScript |
| API Key | 选填 | 使用大模型 |

## 五分钟安装

```bash
git clone https://github.com/shangjing123/bizpilot.git
cd bizpilot
python3 bizpilot.py serve
```

### 打开商拓副驾工作台

保留终端窗口，点击[本地工作台](http://127.0.0.1:8765/app/)。服务只监听本机地址，网页目录仅为 `docs/`。按 `Ctrl+C` 停止。

需要大模型时，点击输入框旁的 **API Key**，选择 AIHubMix、DeepSeek 或兼容 Chat Completions 的 HTTPS 服务。服务商需允许浏览器跨域请求。每次设置默认可用 3 次，每次最多输出 640 个 token。失败也消耗一次机会，程序不会自动重试。刷新或断开后需要重新填写。

### 在命令行使用商拓副驾

另开一个终端，在仓库根目录选一行运行。

```bash
python3 bizpilot.py plan
python3 bizpilot.py card M008
python3 bizpilot.py search "M014 本周核销了多少单？"
python3 bizpilot.py visit "今天拜访M008，老板说周五再联系。"
```

命令行如需接入 AIHubMix，先检查根目录是否已有 `.env`。如果没有，把 [`.env.example`](.env.example) 复制为 `.env`。填写 `AIHUBMIX_API_KEY` 并确认 `AIHUBMIX_MODEL` 是账号有权使用的模型。命令行和网页分别配置。以下命令会尝试调用一次模型，可能产生费用。

```bash
python3 bizpilot.py card M008 --ai
```

## 如何使用各个工具

把鼠标移到左侧边缘，或点击输入框左下角的侧栏按钮。可以从抽屉选择工具，也可以直接在对话框输入需求。

### 进店攻防卡

建议流程

```text
选中 M008 → 查看进店卡 → 核对下单与核销 → 准备开场白
```

提问示例

```text
我要去 M008，帮我准备进店攻防卡。
```

### 拜访跟进

建议流程

```text
输入拜访笔记 → 按店整理 → 核对下一步 → 复制草稿
```

提问示例

```text
今天拜访 M008，老板说周五再联系，帮我整理拜访纪要。
```

### 准入与陪练

建议流程

```text
输入套餐文案 → 查看预审结果 → 四轮老板陪练 → 复盘
```

提问示例

```text
帮我预审餐饮团购文案“全城最低价，保证有效”。
```

### KPI 雷达

建议流程

```text
查看月度目标 → 测算缺口 → 打开明日联合方案 → 逐店核对依据
```

提问示例

```text
明天应该重点跟进哪几家店，怎么跟老板聊？
```

## 本地数据与输出

| 位置 | 内容 |
| --- | --- |
| [`docs/app/knowledge_base/`](docs/app/knowledge_base/) | 仿真数据库、类目规则和禁用词。 |
| [`docs/app/overview.json`](docs/app/overview.json) | 样例周期、门店概览、数据条数。 |
| [`docs/app/merchant_data/`](docs/app/merchant_data/) | 任务分发、资料检索、工具代码和表结构。 |
| [`docs/app/py/`](docs/app/py/) | 浏览器内运行 Python 和 SQLite 所需的文件。 |
| 当前网页内存 | 最近任务、草稿和选填的密钥。 |
| `.env` | 仅本地命令行读取，Git 忽略，网页目录之外。 |
| 终端 | 直接显示查询结果和报告。 |

样例含 20 条周经营记录、13 条隐去原文的跟进记录和 1 套 KPI 目标。两周记录只能用来演算，无法证明完整月业绩。缺失值按未知处理。`docs/` 下的文件都可以公开访问，请勿放入真实客户资料或密钥。

## 许可

项目所有者尚未为原创代码指定许可。随项目分发的第三方内容见 [DeepSeek 的 MIT 声明](THIRD_PARTY_LICENSE.txt)及 [Pyodide 许可说明](docs/app/py/NOTICE.txt)。

## 参与贡献

请先阅读[贡献指南](CONTRIBUTING.md)和[行为准则](CODE_OF_CONDUCT.md)。反馈问题时，请使用仿真店号，并遮住截图中的密钥及个人资料。
