---
name: principle-migrate-callers-then-delete-legacy-apis
description: "Apply when introducing a new internal API while old callers still exist. Migrate callers and delete the old API in the same wave instead of preserving compatibility layers."
metadata:
  key: local/pstack-paperclip/principle-migrate-callers-then-delete-legacy-apis
  sources:
    - kind: github-dir
      repo: michael-denyer/pstack-claude
      path: plugins/pstack/skills/principle-migrate-callers-then-delete-legacy-apis
      commit: c2463a4db9f83c3f19660ad0c946f5a73ec50fbc
      attribution: Michael Denyer, Lauren Tan, and upstream contributors
      license: MIT
      usage: vendored
---

# principle-migrate-callers-then-delete-legacy-apis — Paperclip / Codex

这是按角色分配的入口；上游正文、引用、脚本和许可证位于已绑定的 **pstack-codex-runtime** 技能中，并非空链接引用。

1. 先读取本 Agent 的职责与 paperclip-pstack-flow，技能不能扩展角色权限。
2. 从技能目录定位 pstack-codex-runtime，运行其 `scripts/prepare.mjs <本角色 slug>`。不要猜测 /etc/codex 或 Claude 插件目录。
3. 读取输出的 CodexMapping 和 `<root>/skills/principle-migrate-callers-then-delete-legacy-apis/SKILL.md`，保留其相对引用关系。
4. 仅执行本角色授权范围内的步骤。跨角色派工、用户审批、发布和合并规则以团队指令为准；不可将 local subagent 当作独立公司审查门禁。
5. 不运行全局 hook 或 setup-pstack，不切换模型提供商，不读取无关公司会话。缺少前置条件时向主管报告具体阻塞。

固定来源：[principle-migrate-callers-then-delete-legacy-apis](https://github.com/michael-denyer/pstack-claude/tree/c2463a4db9f83c3f19660ad0c946f5a73ec50fbc/plugins/pstack/skills/principle-migrate-callers-then-delete-legacy-apis)。
