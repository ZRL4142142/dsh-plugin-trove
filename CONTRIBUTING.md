# 参与 DSH 插件宝库

感谢愿意补充或更新条目！本目录只保存插件元数据，不会复制插件代码。

## 收录要求

- 插件托管在公开的 GitHub 仓库。
- 仓库根目录的 `package.json` 声明了 `dsh.bundle.patch`，即它是一个 Cordis 组合包（bundle）。
- 插件的 `name`、`version` 是有效的包名与 SemVer 版本。
- 提供清楚的用途说明，且说明与实际功能一致。
- 仓库包含许可证，维护状态可见。
- 不收录空壳、纯广告、恶意或明显侵犯他人权利的项目。

## 方式一：直接提交 Pull Request

1. Fork 本仓库并新建分支。
2. 在 [`sources.json`](sources.json) 的 `sources` 中添加条目：

   ```json
   {
     "repo": "owner/repo",
     "category": "presets",
     "labels": ["agent-preset"],
     "title": { "zh": "中文标题", "en": "English title" },
     "description": {
       "zh": "一句话中文说明。",
       "en": "One-line English description."
     }
   }
   ```

   - `category` 必须是 `sources.json` 顶层 `categories` 中已声明的 ID；需要新分类时请一并声明。
   - `labels` 只能使用顶层 `labels` 中已声明的 ID；需要新标签时请一并声明。
   - `title` 与 `description` 必须是同时包含 `zh` 和 `en` 的本地化对象。
   - 每个仓库在目录中只出现一次，且 `package.json` 的包名不能重复。
   - 默认使用 Git 来源并固定到默认分支的最新提交；仓库使用非 SHA-1 对象或只通过 npm 分发时，可加 `"source": "npm"`，此时版本与发布时间从 npm registry 读取。

3. 安装依赖并刷新索引与表格：

   ```sh
   npm install
   GITHUB_TOKEN=$(gh auth token) npm run build
   npm run validate
   ```

   这会更新 `index.json` 和 README 中的条目表格。请把这两个文件一起提交。
   只想新增自己的条目时，也可以只保留自己的改动后再运行生成脚本。

4. 提交 Pull Request，说明插件的用途、仓库地址与测试过的 DSH 版本。

CI 会用官方校验器检查 `index.json` 的格式。

## 方式二：提交 Issue

如果你不熟悉 JSON 或 Git，可以新开 Issue，写明：

- 插件仓库地址
- 一句话用途
- 建议的分类与标签
- 你测试过的 DSH 版本

维护者会代为整理并加入目录。

## 更新已有条目

`index.json` 中的版本固定到生成时的默认分支提交。插件发布新版本后，重新运行 `npm run build` 即可刷新版本、提交、图标与星标。也可以在 Issue 中提醒维护者刷新。

## 审核与免责声明

审查主要确认格式、分类与描述是否准确，**不做代码安全审计**。收录不代表背书。目录中的插件由各自作者维护，使用者应自行评估风险。
