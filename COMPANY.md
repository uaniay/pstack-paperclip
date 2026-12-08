---
name: Pstack Codex Engineering
description: "Role-scoped pstack engineering team for Paperclip: plan, implement, independently verify and review, then deliver."
slug: pstack-codex-engineering
schema: agentcompanies/v1
version: 0.1.0
license: MIT
authors:
  - name: Yifan Liu
goals:
  - Deliver verified changes with explicit role ownership and durable handoffs
  - Preserve independent review and behavioral verification before delivery
includes:
  - agents/engineering-orchestrator/AGENTS.md
  - agents/project-analyst-architect/AGENTS.md
  - agents/implementation-engineer/AGENTS.md
  - agents/verification-engineer/AGENTS.md
  - agents/independent-reviewer/AGENTS.md
  - agents/delivery-engineer/AGENTS.md
  - agents/knowledge-skills-maintainer/AGENTS.md
---

# Pstack Codex Engineering

复用已有工程组织的角色分工，按职责分配 pstack 技能。主管 → 架构 → 实现 → 独立验证与审查 → 交付；Knowledge 按需复盘。所有角色默认 Codex。测试 Agent 不在包中。项目仓库与公司连接由安装目标配置，包中不包含实例 ID、凭据或主机路径。

Generated from [pstack-claude](https://github.com/michael-denyer/pstack-claude) with the company-creator skill from [Paperclip](https://github.com/paperclipai/paperclip).
