<p align="center">
  <img src="docs/assets/bizpilot-workspace.svg" alt="BizPilot workspace preview with sales tools, a monthly briefing and the API Key control" width="920">
</p>

<h1 align="center">BizPilot · 商拓副驾</h1>

<p align="center">
  A local-first workspace for field sales and city managers.<br>Plan store visits, assign territories and track progress from individual tasks to city targets.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.10%2B-326690?style=flat-square&amp;logo=python&amp;logoColor=white" alt="Python 3.10+">
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&amp;logo=node.js&amp;logoColor=white" alt="Node.js 22+">
  <img src="https://img.shields.io/badge/local--first-SQLite-168f91?style=flat-square&amp;logo=sqlite&amp;logoColor=white" alt="Local-first SQLite">
  <img src="https://img.shields.io/badge/Pyodide-0.27.7-575b57?style=flat-square" alt="Pyodide 0.27.7">
  <a href="https://github.com/shangjing123/bizpilot/actions/workflows/ci.yml"><img src="https://github.com/shangjing123/bizpilot/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <a href="https://shangjing123.github.io/bizpilot/login/"><strong>Sign in or try the demo</strong></a>
  ·
  <a href="#five-minute-installation"><strong>Five-minute installation</strong></a>
  ·
  <a href="https://github.com/shangjing123/bizpilot/issues"><strong>Report an issue</strong></a>
</p>

> [!NOTE]
> [简体中文](README.zh-CN.md) · [Product page](https://shangjing123.github.io/bizpilot/) · [Try a store card](https://shangjing123.github.io/bizpilot/app/?view=card&id=M008)
>
> The Chinese-language demo uses 24 simulated stores and two weeks of sales records. Try `M014 本周核销了多少单？` to see the 48 redemptions recorded in the latest sample week. No account or API key is required for local tools.

> [!IMPORTANT]
> **Optional AI requests use your own provider account.** Only enter a key in [API Key settings](https://shangjing123.github.io/bizpilot/app/?view=connection). Selecting **用我的 API 提问** sends your question, limited conversation context and any selected sample facts directly to the chosen provider. Charges may apply. Use fictional examples and a low-limit test key.

## Release history

**2.1 · Cloud accounts and team collaboration**　[Open the shared sign-in page](https://shangjing123.github.io/bizpilot/login/)

1. Register as a manager (城市经理人). Open 邀请成员, select an individual sales seat by name and create a single-use invitation. Share it only with the intended member. Codes expire in 24 hours.
2. The rep chooses 凭邀请码加入团队 during sign-up. An existing cloud sales account can use 加入团队 in the drawer. Each member account binds to one seat.
3. Select 分配任务 and save an action, owner and deadline. The assigned rep opens 我的任务, updates the status and sends feedback. A lead can also review group progress and claim group targets.
4. Open 工作进度 as the manager to see changes. Visible pages check for new revisions every 25 seconds and on return. 同步成员反馈 checks immediately. A stale write to the same task is rejected.

Returning browser-only managers can choose 使用旧版浏览器账号 on their original device, then 数据与账号 → 复制到云端. A new cloud account receives a copy after confirmation. Original data, old passwords and model keys stay on the device. Reps can create cloud accounts and join by invitation.

**2.0 · City Manager and shared sign-in**　[Sign in](https://shangjing123.github.io/bizpilot/login/) · [City Manager guide in Chinese](城市经理人使用说明.md)

Choose **一线销售** (field sales) or **城市经理人** (city manager) at registration. Subsequent sign-ins open the workspace for that account automatically. Both roles have guest previews. Sign out from the left drawer to switch accounts.

| New capability | City Manager workflow |
| --- | --- |
| Regional projects | Paste or import a brief, review deadlines and allocate acquisition, active-store and redeemed GMV targets to four groups using past performance, capacity and leads. |
| Territories | Assign ownership of 17 illustrative commercial districts in Chengdu. Prioritize areas by project category and review 24 simulated stores. |
| Merchant calendar | Track anniversaries, renewals and seasonal events. Repeat annually, schedule preparation tasks and export a calendar. Reminders refresh on opening or returning to the workspace. |
| Team planning | Split targets across 20 seats by specialty and workload. Reconcile totals, record actual results, project month-end gaps and prepare meeting notes and reviews. |

Try asking “锦江一组的核心商圈在哪，未来两个月要回访哪些商家，组员怎么分工？” in the manager workspace. The map, projects, teams and results are simulations.

**1.0 · Field sales** retains visit cards, follow-up drafts, eligibility checks, role-play, KPI radar and next-day planning. Both workspaces share the drawer, briefing and chat layout.

### Accounts and storage

- **Web app** uses GitHub Pages with a CloudBase function and PostgreSQL for accounts, teams, projects, calendars, tasks and feedback. Sign in again on a new device. Sessions expire in 12 hours. Use fictional data and a dedicated test password. Password recovery is unavailable. Guest previews, sales drafts and model keys stay outside the team database.
- **Local Python server** stores accounts and projects in SQLite on this machine. Managers can issue single-use invitations valid for 24 hours. Choose **凭邀请码加入团队** at registration to inherit the invited seat’s permissions. Group leads claim group goals and sales members update their own tasks from the sales drawer. Existing local manager accounts still work.

## What is BizPilot?

A shop has one paid order and no redemptions. Should the rep suggest a new promotion? Open the M008 visit card to see the existing order, ask about available booking slots and plan a follow-up before proposing more traffic.

BizPilot uses Python and SQLite for calculations and rule checks. The browser runs the same handlers in a Pyodide worker. An optional language model can help rephrase an opening line or examine a sales objection. The public workspace has no shared model account, CRM connection or write-back service.

## Five field sales components

| Component | Everyday use | Tools |
| --- | --- | --- |
| [Visit cards](docs/app/merchant_data/battlecard.py) | Check a store’s stage, price range and order history before a visit. | `card` |
| [Follow-up drafts](docs/app/merchant_data/visits.py) | Split a visit note into store-level summaries and next actions. | `visit` |
| [Eligibility and practice](docs/app/merchant_data/compliance.py) | Review promotional wording and rehearse a conversation with an owner. | `compliance` · `roleplay` |
| [KPI radar](docs/app/merchant_data/radar.py) | Compare redemptions with targets and prioritize eligible stores. | `radar` · `plan` |
| [Workspace](docs/app/merchant_data/pilot.py) | Route requests, retrieve evidence and present results. | [GUI](docs/app/) · [CLI](bizpilot.py) |

The first four components share the [SQLite schema](docs/app/merchant_data/schema.sql). The [request router](docs/app/merchant_data/dispatch.mjs) interprets Chinese sales questions. Follow-up suggestions can contain fewer than two stores when the evidence runs out.

## Online demo vs. local installation

| Capability | Online demo | Local installation |
| --- | --- | --- |
| Shared sign-in | Cloud sign-in and team invitations | Local accounts and invitations |
| Manager project import | Paste, TXT, Markdown, CSV | Also DOCX, XLSX and text PDFs on Mac |
| Store cards, drafts, practice and KPI views | Browser | Browser |
| Data | Public simulation | Same snapshot by default |
| Explore data without a model | Yes | Yes |
| Optional AI | Temporary browser key | Temporary browser key or separate CLI settings |
| Terminal commands and tests | Unavailable | Available |
| Save changes to merchant records | Read-only demo | Read-only GUI and CLI |

## Requirements

| Dependency | Version | When needed |
| --- | --- | --- |
| Browser | Current Chrome, Edge, Firefox or Safari with WebAssembly | Web workspace |
| Git | 2.x | Clone the repository |
| Python | 3.10+ with SQLite | Local server, CLI and Python checks |
| Node.js | 22+ | Build and test JavaScript |
| API key | Optional | AI analysis only |

## Five-minute installation

```bash
git clone https://github.com/shangjing123/bizpilot.git
cd bizpilot
python3 bizpilot.py serve
```

### Open the BizPilot GUI

Visit [the local workspace](http://127.0.0.1:8765/login/) in a browser. Keep the terminal open. The server binds to loopback and serves only `docs/`. Press `Ctrl+C` to stop it.

Select **API Key** beside the message field to configure AIHubMix, DeepSeek or a compatible HTTPS Chat Completions endpoint. A browser provider must allow cross-origin requests. The page defaults to three attempts per setup, caps output at 640 tokens per request and does not retry failed requests. Disconnect or reload to clear the in-memory key.

### Use BizPilot from the command line

In a second terminal, run any of these from the repository root.

```bash
python3 bizpilot.py plan
python3 bizpilot.py card M008
python3 bizpilot.py search "M014 本周核销了多少单？"
python3 bizpilot.py visit "今天拜访M008，老板说周五再联系。"
```

For optional CLI analysis, copy [`.env.example`](.env.example) to `.env` if it does not exist. Set `AIHUBMIX_API_KEY` and check `AIHUBMIX_MODEL` against your provider account. Web settings and CLI settings are separate. This command makes one billable request if configured.

```bash
python3 bizpilot.py card M008 --ai
```

## How to use the plugins

Use the drawer to open a tool directly or enter a Chinese prompt in the workspace. The flows below show the order of the steps.

### Visit cards

Suggested flow

```text
M008 → card → order and redemption counts → opening question
```

Example request

```text
我要去 M008，帮我准备进店攻防卡。
```

### Follow-up drafts

Suggested flow

```text
Visit notes → visit → review each store → copy the draft
```

Example request

```text
今天拜访 M008，老板说周五再联系，帮我整理拜访纪要。
```

### Eligibility and practice

Suggested flow

```text
Offer text → eligibility check → four practice turns → review
```

Example request

```text
帮我预审餐饮团购文案“全城最低价，保证有效”。
```

### KPI radar

Suggested flow

```text
Monthly target → radar → plan → verify each store’s evidence
```

Example request

```text
明天应该重点跟进哪几家店，怎么跟老板聊？
```

## Local data and outputs

| Location | Contents |
| --- | --- |
| [`cloud/`](cloud/) | Team backend, PostgreSQL schema and setup. |
| [`docs/login/`](docs/login/) · [`docs/access.js`](docs/access.js) | Shared sign-in, browser profiles and role routing. |
| [`docs/manager/`](docs/manager/) · [`city_server.py`](city_server.py) | City workspace, local permissions, project storage and document import. |
| [`docs/app/knowledge_base/`](docs/app/knowledge_base/) | Read-only sample database, category rules and wording checks. |
| [`docs/app/overview.json`](docs/app/overview.json) | Sample period, store summaries and inventory checks. |
| [`docs/app/merchant_data/`](docs/app/merchant_data/) | Agent handlers, retrieval, routing and data schema. |
| [`docs/app/py/`](docs/app/py/) | Bundled Python runtime and SQLite support. |
| Browser memory | Tasks, drafts and optional credentials for the current page. |
| `.env` | Local CLI settings, ignored by Git and outside the web root. |
| Terminal | Reports go to standard output. |

The fixture contains 20 weekly records, 13 redacted follow-up entries and one KPI target. Two weeks are insufficient to certify a full month of revenue. Missing values remain unknown. Anything under `docs/` is public.

## License

The project owner has not selected a license for original BizPilot code. For bundled third-party material, see [DeepSeek’s MIT notice](THIRD_PARTY_LICENSE.txt) and [Pyodide notices](docs/app/py/NOTICE.txt).

## Contributing

See the [contribution guide](CONTRIBUTING.md) and [code of conduct](CODE_OF_CONDUCT.md). Reproduce issues with sample store IDs and remove any credentials from screenshots.
