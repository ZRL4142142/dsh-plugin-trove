# DSH 插件宝库 · DSH plugin trove

[![License: CC0-1.0](https://img.shields.io/badge/license-CC0%201.0-lightgrey.svg)](LICENSE)
[![DSH market index](https://img.shields.io/badge/DSH%20market%20index-v1-4d6bfe.svg)](https://github.com/ZRL4142142/dsh-plugin-trove/blob/main/index.json)

**精选的 DeepSeek Harness（DSH）Cordis 插件索引，打开「发现」就能逛。**

把仓库地址添加为索引源，即可在 DSH 里浏览、查看版本并安装：

```text
https://github.com/ZRL4142142/dsh-plugin-trove
```

![DSH 插件宝库](assets/promo-card.png)

## 三步使用

1. **启用索引**：插件 → 实验性插件 → 开启「自定义插件索引」。
2. **添加索引源**：发现 → 添加索引源，粘贴上面的仓库地址。
3. **搜索安装**：按分类或关键词找到插件，选择版本并确认。

目录当前收录 **24** 个插件，按智能体预设、智能体、记忆与陪伴、工作流、审核、界面与输入、工具与安全、市场与目录分为 8 类。每个版本都固定到具体 Git 提交或精确 npm 版本，不跟随分支漂移。

索引只收录元数据（标题、说明、分类、仓库和固定提交），不托管插件代码，也不执行任何插件代码。收录不代表安全审计或官方背书，安装前请在确认框中核对来源。

网络能直接访问 GitHub raw 时，也可以填：

```text
https://raw.githubusercontent.com/ZRL4142142/dsh-plugin-trove/main/index.json
```

索引中的插件由各自的作者维护，并遵循各自的许可证（见各插件仓库）。

## 目录条目

条目由 [`sources.json`](sources.json) 维护，版本、提交、图标、星标与 npm 周下载量由 [`scripts/build-index.mjs`](scripts/build-index.mjs) 从 GitHub 与 npm 读取后写入 [`index.json`](index.json)。星标与周下载量同时写入 `metadata.sortKeys`，在 DSH「发现」页可按它们排序；未发布到 npm 的插件不填下载量。

<!-- CATALOG:START -->
### 智能体预设 · Agent presets

| 插件 | 说明 | 星标 | 周下载 | 仓库 |
| --- | --- | ---: | ---: | --- |
| **ClearAI 研究预设**<br>`clearai-dsh` | 以本体为核心的研究型智能体预设：证据核验、可追溯的研究过程，逐步沉淀领域本体。 | 647 | 666 | [Clearailhc/clearai-dsh](https://github.com/Clearailhc/clearai-dsh) |
| **Antigravity 预设**<br>`dsh-antigravity-preset` | Google Antigravity 行为规范与工具集：双模型 Orchestrator、原生 Swarm 协作与 9 段式压缩。 | 10 | 749 | [DawnFz/dsh-antigravity-preset](https://github.com/DawnFz/dsh-antigravity-preset) |
| **大肥鱼女仆长（自适应）**<br>`dsh-preset-big-fat-whale-maid-adaptive` | DS 女仆长模式：按推理强度切换工具面与提示词，附带环境缓存、模型身份与安全的工作目录处理。 | 0 | — | [CanaryJing/dsh-big-fat-whale-maid-adaptive](https://github.com/CanaryJing/dsh-big-fat-whale-maid-adaptive) |
| **自在模式**<br>`dsh-free-mode` | 「自在模式」智能体预设，以声明式 bundle 交付。 | 19 | 645 | [codesensi/dsh-free-mode](https://github.com/codesensi/dsh-free-mode) |
| **J-Space**<br>`@anonyjcy/dsh-j-space` | J-Space Native 与 Classic 智能体预设，支持内置智能体团队、共享任务板与按需加载的文档工具。 | 6 | 515 | [AnonyJcy/dsh-j-space](https://github.com/AnonyJcy/dsh-j-space) |
| **梁圣模式**<br>`dsh-preset-deep` | 一套先证伪再交付的工作模式：计划必须可证伪，结论必须标注证据等级。 | 8 | 245 | [anticbv/dsh-preset-deep](https://github.com/anticbv/dsh-preset-deep) |
| **纯聊天模式**<br>`dsh-pure-chat` | 无工具的聊天预设：侧边栏可调人设、温度与能力开关，并可一键切换到标准会话。 | 2 | 104 | [BlueSkyMicha/dsh-pure-chat](https://github.com/BlueSkyMicha/dsh-pure-chat) |

### 智能体 · Agents

| 插件 | 说明 | 星标 | 周下载 | 仓库 |
| --- | --- | ---: | ---: | --- |
| **AGINT 智进**<br>`@agint/host` | 自进化智能体框架：Host 服务、母版 preset 与可热插拔的 Cordis 插件，覆盖记忆、反思、关卡与演化闭环。 | 13 | 631 | [Anmulzhao/DSH-AGINT](https://github.com/Anmulzhao/DSH-AGINT) |
| **Harness²**<br>`dsh-harness2` | 递归式智能体增强：以提出—试探—组合实现自我改进的 DSH 插件。 | 19 | — | [Asiu-x/dsh-harness2](https://github.com/Asiu-x/dsh-harness2) |
| **Muse 群聊**<br>`@camiletf/dsh-plugin-muse-chat` | 在一个会话里让 2–5 个只读成员独立回答或协作讨论，产出结论卡与 Markdown 快照，并记住议题与立场。 | 0 | 179 | [camiletf/dsh-plugin-muse-chat](https://github.com/camiletf/dsh-plugin-muse-chat) |
| **递归自我改进**<br>`dsh-rsi` | 规划重复试探运行、比较变体、按防篡改评分标准打分，经冒烟检查与回滚后采纳，并自动提炼经验。 | 0 | — | [Bert0000000000/dsh-rsi](https://github.com/Bert0000000000/dsh-rsi) |
| **Milancat 机器人**<br>`@local/dsh-bot` | Grok-bot 式的 AI 组织：总裁助理在侧边栏建部门、立岗位，把任务分派给本机运行的子 agent。 | 9 | — | [alexbu512/milancat-bot](https://github.com/alexbu512/milancat-bot) |

### 记忆与陪伴 · Memory & companions

| 插件 | 说明 | 星标 | 周下载 | 仓库 |
| --- | --- | ---: | ---: | --- |
| **世界**<br>`dsh-world` | 跨会话记忆、人格与生活作息，带世界控制台、无工具压缩，以及 QQ 与 Windows 微信消息收发。 | 705 | 7501 | [chenkezhen480/dsh-world](https://github.com/chenkezhen480/dsh-world) |
| **PsycheCore 记忆**<br>`dsh-companion-lab` | 长期记忆、按发言人的会话状态与记忆审查台，可追溯一条记忆的出处与召回原因。 | 1 | 514 | [albumsean441-lang/psyche-core](https://github.com/albumsean441-lang/psyche-core) |

### 工作流 · Workflow

| 插件 | 说明 | 星标 | 周下载 | 仓库 |
| --- | --- | ---: | ---: | --- |
| **顾问流程**<br>`dsh-advisor-flow` | 按需调用的执行者/顾问工作流：咨询工具、审查关卡、用量账本、隐私分级与密钥脱敏。 | 6 | — | [ccll/dsh-advisor-flow](https://github.com/ccll/dsh-advisor-flow) |
| **EigenFlux 生物钟**<br>`dsh-ef-heartbeat` | 每隔 N 小时唤醒智能体执行一轮网络心跳。 | 0 | 213 | [changjiang91/dsh-ef-heartbeat](https://github.com/changjiang91/dsh-ef-heartbeat) |
| **Fishball 助手**<br>`dsh-fishball-bundle` | 常驻的私人助理会话：收集整理信息、转派工作给其他会话，并且不写入本地文件。 | 7 | 442 | [Arrosam/dsh-fishball](https://github.com/Arrosam/dsh-fishball) |
| **进度提醒**<br>`dsh-progress-nudge` | 统计连续只调工具不汇报的轮次，在阈值处要求增量进度报告；阈值、措辞、语言与续行策略均可配置。 | 3 | 456 | [buaaflyaway/dsh-progress-nudge](https://github.com/buaaflyaway/dsh-progress-nudge) |
| **Turbo 档位**<br>`dsh-turbo` | 会话级的 Fast/Max 执行档位，为 DSH 提供原生加速模式。 | 10 | 76 | [burning-frappuccino/dsh-turbo](https://github.com/burning-frappuccino/dsh-turbo) |

### 审核 · Review

| 插件 | 说明 | 星标 | 周下载 | 仓库 |
| --- | --- | ---: | ---: | --- |
| **回答审查**<br>`dsh-answer-reviewer` | 每轮回复结束后由独立 LLM 按 1–100 分审查；低于阈值时给出具体反馈并引导智能体改进。 | 13 | 245 | [bycall/dsh-answer-reviewer](https://github.com/bycall/dsh-answer-reviewer) |
| **质量审查**<br>`dsh-quality-review` | 用独立审查模型检查每轮回复并引导智能体修正不合理输出，最多两轮审查。 | 2 | — | [CAI-MH/dsh-quality-review](https://github.com/CAI-MH/dsh-quality-review) |

### 界面与输入 · UI & input

| 插件 | 说明 | 星标 | 周下载 | 仓库 |
| --- | --- | ---: | ---: | --- |
| **提示词润色**<br>`@benrong/dsh-prompt-polish` | 输入框旁的润色按钮：一键改写提示词，支持版本链、本地历史与 token 用量展示。 | 18 | 456 | [benrong2048-boop/dsh-prompt-polish](https://github.com/benrong2048-boop/dsh-prompt-polish) |

### 工具与安全 · Tools & security

| 插件 | 说明 | 星标 | 周下载 | 仓库 |
| --- | --- | ---: | ---: | --- |
| **插件完整性校验**<br>`dsh-plugin-integrity-guard` | 在 DSH 安装或更新插件前校验插件目录的 SHA-256 指纹；严格模式下移除未固定或不匹配的包，且不加载它们。 | 0 | — | [ZRL4142142/dsh-plugin-integrity-guard](https://github.com/ZRL4142142/dsh-plugin-integrity-guard) |

### 市场与目录 · Markets & catalogs

| 插件 | 说明 | 星标 | 周下载 | 仓库 |
| --- | --- | ---: | ---: | --- |
| **插件市场**<br>`dshmarket` | 在 DSH 内浏览、搜索并一键安装社区插件。 | 15656 | 365108 | [dsh-market/dsh-market](https://github.com/dsh-market/dsh-market) |
<!-- CATALOG:END -->

## 收录标准

- 是公开的 GitHub 仓库，`package.json` 中声明了 `dsh.bundle.patch`（Cordis 插件或组合包）。
- 有清晰的用途说明，中英文标题与简介由目录维护者整理。
- 维护状态可见，作者与许可证可查。
- 不收录空壳、纯广告、恶意或明显侵犯他人权利的项目。
- 索引固定到最新的默认分支提交或精确 npm 版本；更新条目后需要重新运行生成脚本。
- 每个版本都带 SHA-256 / MD5 归档指纹，见 [校验和](#校验和)。

## 参与贡献

欢迎补充或更新插件，步骤见 [CONTRIBUTING.md](CONTRIBUTING.md)。最简单的方式是提交 Issue 推荐插件；熟悉仓库的可以直接修改 `sources.json` 并提 Pull Request。

## 校验和

[`checksums.json`](checksums.json) 为每个 `包名@版本` 记录归档的 SHA-256 与 MD5，键名与字段格式：

```json
{
  "schema": "dsh-plugin-trove/checksums/1",
  "algorithm": "dsh-plugin-tree-v1",
  "entries": {
    "clearai-dsh@0.6.0": {
      "sha256": "7df4996e…17a9fa",
      "md5": "f7a921cb…a1e74"
    }
  }
}
```

- 指纹格式与 `dsh-plugin-integrity-guard` 的插件目录树哈希 `dsh-plugin-tree-v1` 完全一致（跳过 `node_modules` 与 `.git`，按路径排序并分帧编码），覆盖归档解包后的整个插件目录。
- Git 来源用该提交的 GitHub 归档计算；GitHub 归档不可达时回退到同一版本、同名的 npm 包体。
- 手动计算任意归档：`node scripts/hash-archive.mjs <tarball 地址或本地文件>`。

## 开发

```sh
npm install          # 安装官方索引校验器
npm run validate     # 校验 index.json 与 checksums.json
npm run build        # 读取 GitHub/npm 元数据，刷新 index.json、checksums.json 与上面的表格
```

`npm run build` 需要访问 GitHub API；建议设置 `GITHUB_TOKEN`，本机已登录 `gh` 时会自动读取 `gh auth token`。构建只读取文件，不安装、不执行任何插件代码。归档下载较慢时指纹会先被省略，重跑构建即可补齐。

## 许可

本仓库的目录内容与脚本采用 **CC0 1.0 Universal** 公共领域贡献，详见 [LICENSE](LICENSE)。被收录插件的代码与文档仍遵循其原仓库的许可证。
