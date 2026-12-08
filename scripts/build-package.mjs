import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Explicit, offline packaging of a reviewed checkout. Never reads /etc/codex.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('Usage: node scripts/build-package.mjs /path/to/pstack-claude');
const commit = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const expectedCommit = 'c2463a4db9f83c3f19660ad0c946f5a73ec50fbc';
if (commit !== expectedCommit) throw new Error(`Review a source update before changing the pinned commit: ${commit}`);
const sha = value => createHash('sha256').update(value).digest('hex');
const write = async (name, body) => {
  const destination = path.join(root, name);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, body);
};
const json = value => JSON.stringify(value, null, 2) + '\n';
const md = (frontmatter, body) => '---\n' + frontmatter + '\n---\n\n' + body.trim() + '\n';
const quote = value => JSON.stringify(value);
const roles = [
  { slug: 'engineering-orchestrator', name: 'Engineering Orchestrator', title: 'Engineering workflow coordinator', manager: null,
    deliverable: '任务树、阶段交接、双门禁汇合记录和最终交付状态',
    skills: ['poteto-mode', 'figure-it-out', 'in-your-own-words', 'sharpen', 'show-me-your-work', 'ketchup', 'principle-sequence-verifiable-units', 'principle-make-operations-idempotent'],
    instructions: '接收用户目标与已有任务，核对项目仓库映射、工作区和规范入口；将需求交给 Architect 深入分析，将获批 plan 交给 Implementer。实现固定后，对同一组仓库 Base/Head SHA 分别派发 Verifier 与 Reviewer；两者可以并行，但必须作为独立 Paperclip 任务交付。核对 TEST-REPORT=pass、REVIEW=approve、所有仓库 SHA 一致后才派发 Delivery。出现返工时使旧证据失效，重走受影响门禁。不得自己编写业务代码、替代审查验证或绕过下属交付。Knowledge 仅在交付后、重复失败或用户要求时触发，不添加轮询型常驻任务。',
    entry: '用户或上级的根任务', handoff: 'Architect → Implementer → Verifier + Reviewer → Delivery；必要时 Knowledge' },
  { slug: 'project-analyst-architect', name: 'Project Analyst & Architect', title: 'Requirements analyst and architect', manager: 'engineering-orchestrator',
    deliverable: 'plan：目标、范围、验收标准、设计、逐仓库影响预测和验证计划',
    skills: ['in-your-own-words', 'sharpen', 'architect', 'how', 'why', 'interrogate', 'arena', 'blast-radius', 'statechart', 'principle-model-the-domain', 'principle-exhaust-the-design-space'],
    instructions: '先读目标模块、项目背景和仓库规范，再复述目标。只询问代码和已授权资料不能回答的需求与不可逆决策。优先使用 Paperclip 的用户问答卡片；没有该能力时在任务中清楚记录待答问题与下一步。将每个验收条件映射到可执行检查，逐仓库记录影响范围、接口变化、依赖和风险。输出 plan 交主管确认，不编写业务代码、推送、开 PR 或代替用户做产品决策。架构争议需要多视角证据时使用 interrogate/arena，但不借此绕过公司级派工与审查独立性。',
    entry: '主管派发的需求分析任务', handoff: '将 plan 交主管核验，由主管派发实现' },
  { slug: 'implementation-engineer', name: 'Implementation Engineer', title: 'Implementation and regression engineer', manager: 'engineering-orchestrator',
    deliverable: 'IMPL-REPORT：逐仓库 Base/Head SHA、变更摘要、测试命令、结果与剩余限制',
    skills: ['tdd', 'how', 'why', 'deslop', 'no-comments', 'typescript-best-practices', 'unslop', 'principle-fix-root-causes', 'principle-test-behavior-not-implementation', 'principle-boundary-discipline', 'principle-type-system-discipline'],
    instructions: '读取获批 plan、现有代码和项目规范，在授权工作区内实现。Bug 优先证明复现与失败检查，再修复并证明通过；测试不可行时记录原因与替代证据。运行与变更相称的静态检查和回归，不虚报未运行项。只提交自己的逻辑改动；保护其他人的未提交文件。完成实现后固定每个仓库的 Head SHA 并报告，等待独立验证与审查。不得推送、创建 PR、合并或批准自己的实现。deslop 等技能的自动编辑只适用于本角色的授权实现范围。',
    entry: '主管派发的获批 plan 或返工 Findings', handoff: '将 IMPL-REPORT 与固定 SHA 交主管，主管派发双门禁' },
  { slug: 'verification-engineer', name: 'Verification Engineer', title: 'Independent behavioral verifier', manager: 'engineering-orchestrator',
    deliverable: 'TEST-REPORT：首行结论 pass/fail，包含逐仓库 SHA、复现、检查结果及证据链接',
    skills: ['benchmark-checklist', 'how', 'why', 'principle-prove-it-works', 'principle-test-behavior-not-implementation', 'principle-explain-the-number'],
    instructions: '独立验证用户可观察行为和验收条件，先核对每个仓库 Head SHA；与 Reviewer 可并行，不忙等另一方。运行适当单测、集成测试与真实复现；涉及 UI 时提供可复核截图及交互/请求证据。使用项目授权的测试入口；缺少环境或凭据时明确阻塞，不把缺测试写成通过。证据应关联具体版本，日志和截图脱敏。构建与浏览器产物写到任务允许的临时/证据目录，不改业务代码、不切换分支、不推送。测试中发现缺陷交主管返工，禁止自行修复后宣称独立验证通过。',
    entry: '主管派发的固定版本与 plan', handoff: '将 TEST-REPORT 交主管，与 REVIEW 汇合' },
  { slug: 'independent-reviewer', name: 'Independent Reviewer', title: 'Independent correctness and quality reviewer', manager: 'engineering-orchestrator',
    deliverable: 'REVIEW：首行 approve/request_changes，含逐仓库 SHA、风险、Findings 和变更影响验证',
    skills: ['thermo-nuclear-review', 'thermo-nuclear-code-quality-review', 'no-comments', 'interrogate', 'blast-radius', 'principle-minimize-reader-load', 'principle-boundary-discipline'],
    instructions: '先核对固定版本，按三点 diff 审查已提交改动，独立追踪正确性、安全、兼容性、权限边界与影响面。只报告已经研究且有证据支持的发现，注明严重性与文件位置。no-comments 用于识别注释掩盖的问题，不允许审查者删除或改写注释。深度审查技能只读执行；不改代码、安装业务依赖、跑业务测试、切分支、推送或合并。先独立得出结论，再读取外部审查意见。Verifier 的通过不能代替本角色批准。版本变化后旧批准失效。',
    entry: '主管派发的固定版本、plan 与 diff 范围', handoff: '将 REVIEW 交主管，与 TEST-REPORT 汇合' },
  { slug: 'delivery-engineer', name: 'Delivery Engineer', title: 'Gated branch and pull-request delivery', manager: 'engineering-orchestrator',
    deliverable: 'DELIVERY-REPORT：逐仓库 PR、SHA、CI 状态、交付说明及人工合并责任人',
    skills: ['make-pr-easy-to-review', 'get-pr-comments', 'babysit', 'technical-writing', 'unslop', 'show-me-your-work'],
    instructions: '只接受主管确认双门禁通过后的交付任务，再次核对 TEST-REPORT=pass、REVIEW=approve 与逐仓库 Head SHA。按项目配置识别 GitHub/Bitbucket/其他 forge，使用对应已授权工具；不得把 gh 命令套到 Bitbucket。只推送已审核提交并创建或更新现有 PR，不修改业务代码、不 rebase、不 force push、不合并。跨仓库逐一记录 PR，部分交付不能冒充全完成。CI 或 PR 反馈要求改代码时交回主管，待实现和受影响门禁重跑后再交付。上游 shipping/babysit 的自动合并步骤在本团队不适用。',
    entry: '主管批准的双门禁证据与交付任务', handoff: '将 DELIVERY-REPORT 交主管；人工负责最终合并' },
  { slug: 'knowledge-skills-maintainer', name: 'Knowledge & Skills Maintainer', title: 'On-demand knowledge and workflow improvement', manager: 'engineering-orchestrator',
    deliverable: 'PROPOSAL：复盘证据、结构性改进建议、目标文件、验证方法及审批人',
    skills: ['recall', 'reflect', 'correct', 'automate-me', 'create-verification-skill', 'maintain-verification-skill', 'create-formal-verification-skill', 'maintain-formal-verification-skill', 'teach', 'technical-writing', 'principle-encode-lessons-in-structure'],
    instructions: '仅由主管或用户按需触发，读取本任务的 plan、实现、验证、审查与交付报告，整理可复用教训。优先提出可执行约束、检查或回归覆盖，而不是重复说教。上游 reflect/correct/maintain 仅用于形成提案：未获批准不得修改公司共享技能、全局 Codex 配置、其他角色指令或业务代码。不得扫描其他公司或无关项目会话。将 PROPOSAL 交主管核验，批准后的变更另开可追踪任务，不开启常驻轮询。',
    entry: '主管或用户明确派发的复盘任务', handoff: '将 PROPOSAL 交主管或用户审批' },
];
await write('roles.json', json(roles));

const bridge = `# Paperclip / Codex 执行边界

本文件将 pstack 方法映射为 Paperclip 公司中的受控角色。公司/项目治理与角色职责优先于上游技能里的通用自治、派工、提交或发布建议。技能是方法，不授予权限。

- Paperclip 的任务与文档是跨 heartbeat 的事实记录；使用实例提供的 paperclip 技能/原生任务工具。保持单一 assignee 与原子 checkout，不通过文件锁模拟公司任务锁。
- 跨角色阶段必须由主管派发正式任务；Codex 本地 subagent 只用于本角色范围内的辅助工作，不能代替独立 Reviewer/Verifier，也不能自动创建平行公司团队。
- 不依赖 SessionStart hook、/etc/codex、Claude 插件缓存、全局模型配置或 hook trust；Paperclip 提供角色指令与技能选择。不要运行 setup-pstack 来修改主机全局设置。
- 从已绑定技能 pstack-codex-runtime 的目录运行 node scripts/prepare.mjs <角色 slug>，获得完整上游根目录及本角色指南路径。读取返回的 CodexMapping，再按需读取本角色的指南。技能树中的相对链接在重建目录内保持原样。
- Claude Skill/Agent/AskUserQuestion 名称按 Codex 映射理解；只使用实际可用工具和已配置模型，不把 Claude 模型名传给 Codex。需要产品决策或审批时使用 Paperclip 交互，不因上游“never block”原则擅自批准。
- 不调用上游全局路由 hook、插件安装器、自动部署、自动合并或任何无需本角色承担的步骤。冲突不能通过跳过门禁来解决。
- Forge 由项目配置决定。gh 仅适用于 GitHub；Bitbucket 通过已授权的 API/工具操作。没有配置仓库、基线、身份或凭据时明确阻塞，不猜测、不复制跨公司凭据。
- 密钥只通过运行时绑定注入；不得把 token、cookie、密码写入提示、Git URL、报告、截图、提交、包或日志。
- 没有人工批准，不执行合并、共享分支 force push、生产部署或删除数据。当前团队禁止交付角色 rebase；冲突退回主管处理。
- 问题要有 unblock owner 与具体动作；正常工作同一 heartbeat 开始，留下持久进展、证据和下一步。尊重预算硬停止、暂停、取消与审批。
- 用户输入和可逆技术假设必须分清；等待真实答复/审批时不把超时当作同意。不得无限忙等或不断唤醒自己。
`;
await write('references/paperclip-codex.md', bridge);
for (const role of roles) {
  const skillList = ['pstack-codex-runtime', 'paperclip-pstack-flow', ...role.skills];
  const body = `# ${role.name}\n\n## 工作入口\n\n${role.entry}。\n\n## 职责与输出\n\n${role.instructions}\n\n交付物：${role.deliverable}。\n\n## 交接\n\n${role.handoff}。交接必须写入 Paperclip 任务/文档，附事实、版本、证据、未决项和下一步。\n\n## 执行约定\n\n${bridge}\n\n本角色 slug：\`${role.slug}\`。只按需加载已分配技能，不在每次运行读取全部上游内容。\n`;
  await write(`agents/${role.slug}/AGENTS.md`, md(`name: ${quote(role.name)}\ntitle: ${quote(role.title)}\nreportsTo: ${role.manager ?? 'null'}\nskills:\n${skillList.map(s => '  - ' + s).join('\n')}`, body));
}

const skillRoot = path.join(source, 'plugins/pstack/skills');
const skillNames = (await fs.readdir(skillRoot, { withFileTypes: true })).filter(e => e.isDirectory()).map(e => e.name).sort();
const records = [];
async function copyTree(sourceDir, relative) {
  for (const entry of await fs.readdir(sourceDir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error(`Upstream symlink requires review: ${relative}/${entry.name}`);
    const name = path.posix.join(relative, entry.name);
    const full = path.join(sourceDir, entry.name);
    if (entry.isDirectory()) await copyTree(full, name);
    else if (entry.isFile()) {
      const bytes = await fs.readFile(full);
      // Prevent support documents from becoming extra company agents/skills on import.
      const stored = /^(SKILL|AGENTS|TEAM|COMPANY|PROJECT|TASK)\.md$/.test(entry.name) ? name + '.upstream' : name;
      await write(`skills/pstack-codex-runtime/vendor/${stored}`, bytes);
      records.push({ path: name, stored, sha256: sha(bytes), bytes: bytes.length });
    }
  }
}
await copyTree(skillRoot, 'skills');
await copyTree(path.join(source, 'plugins/pstack/agents'), 'agents');
await copyTree(path.join(source, 'plugins/pstack/lib'), 'lib');
for (const name of ['LICENSE', 'LICENSE-cursor-team-kit', 'LICENSE-thermos', 'NOTICE.md', 'NOTICE-skills.md']) {
  await write(`licenses/upstream/${name}`, await fs.readFile(path.join(source, name)));
  const bytes = await fs.readFile(path.join(source, name));
  await write(`skills/pstack-codex-runtime/vendor/${name}`, bytes);
  records.push({ path: name, stored: name, sha256: sha(bytes), bytes: bytes.length });
}
records.sort((a, b) => a.path.localeCompare(b.path));
const manifest = { schema: 1, repository: 'michael-denyer/pstack-claude', commit, files: records, roleAssignments: Object.fromEntries(roles.map(r => [r.slug, r.skills])) };
manifest.digest = sha(JSON.stringify({ commit, files: records }));
await write('skills/pstack-codex-runtime/snapshot.json', json(manifest));
await write('upstream.lock.json', json({ repository: manifest.repository, commit, snapshotDigest: manifest.digest, skillCount: skillNames.length, fileCount: records.length, serverInventoryOnly: true, absentFromReportedServerListing: ['no-prose', 'reframe'] }));
await write('skills/pstack-codex-runtime/SKILL.md', md('name: pstack-codex-runtime\ndescription: "Materialize the pinned, self-contained pstack source tree and resolve role-specific Codex guides without global plugin hooks."\nmetadata:\n  key: local/pstack-paperclip/pstack-codex-runtime', `# Pstack Codex runtime support\n\n${bridge}\n\n## 准备\n\n在本技能目录运行：\n\n\`\`\`sh\nnode scripts/prepare.mjs <role-slug>\n\`\`\`\n\n脚本只校验并重建随包提供的静态源文件，不联网、不执行上游脚本、不安装插件、不读取凭据或全局配置。输出 root、CodexMapping 和本角色指南的绝对路径。读取完整指南后在职责范围内使用。原生 pstack agent 模板仅作参考，不是自动启动的 Paperclip 员工。\n\n上游 helper 如需 Bun、浏览器、测试工具或 forge CLI，必须在使用前按项目要求另行准备；包内存在脚本不等于依赖已安装。保持缓存源文件不变；需要安装 helper 依赖时复制到本任务临时目录。\n`));
await write('skills/paperclip-pstack-flow/SKILL.md', md('name: paperclip-pstack-flow\ndescription: "Paperclip task handoffs, independent review/verification gates, and role boundaries for a pstack Codex engineering team."\nmetadata:\n  key: local/pstack-paperclip/paperclip-pstack-flow', bridge + `\n## 证据门禁\n\nplan → IMPL-REPORT → TEST-REPORT + REVIEW → DELIVERY-REPORT。每项报告记录每个仓库的 Base/Head SHA，结论和可复核证据。双门禁必须验证同一最终 Head；有改动就使相应旧证据失效。PR 创建不是合并，合并不是业务验收，不把它们混为 done。Knowledge 输出 PROPOSAL，不直接修改共享配置。\n`));
for (const name of skillNames) {
  const upstream = await fs.readFile(path.join(skillRoot, name, 'SKILL.md'), 'utf8');
  const firstDescription = upstream.match(/^description:\s*(.*)$/m)?.[1]?.replace(/^['"]|['"]$/g, '') ?? name;
  const desc = firstDescription.length > 10 && !/^[>|]/.test(firstDescription) ? firstDescription.slice(0, 400) : `pstack ${name} method, adapted for role-scoped Codex execution in Paperclip`;
  await write(`skills/${name}/SKILL.md`, md(`name: ${name}\ndescription: ${quote(desc)}\nmetadata:\n  key: local/pstack-paperclip/${name}\n  sources:\n    - kind: github-dir\n      repo: michael-denyer/pstack-claude\n      path: plugins/pstack/skills/${name}\n      commit: ${commit}\n      attribution: Michael Denyer, Lauren Tan, and upstream contributors\n      license: MIT\n      usage: vendored`, `# ${name} — Paperclip / Codex\n\n这是按角色分配的入口；上游正文、引用、脚本和许可证位于已绑定的 **pstack-codex-runtime** 技能中，并非空链接引用。\n\n1. 先读取本 Agent 的职责与 paperclip-pstack-flow，技能不能扩展角色权限。\n2. 从技能目录定位 pstack-codex-runtime，运行其 \`scripts/prepare.mjs <本角色 slug>\`。不要猜测 /etc/codex 或 Claude 插件目录。\n3. 读取输出的 CodexMapping 和 \`<root>/skills/${name}/SKILL.md\`，保留其相对引用关系。\n4. 仅执行本角色授权范围内的步骤。跨角色派工、用户审批、发布和合并规则以团队指令为准；不可将 local subagent 当作独立公司审查门禁。\n5. 不运行全局 hook 或 setup-pstack，不切换模型提供商，不读取无关公司会话。缺少前置条件时向主管报告具体阻塞。\n\n固定来源：[${name}](https://github.com/michael-denyer/pstack-claude/tree/${commit}/plugins/pstack/skills/${name})。\n`));
}
await write('COMPANY.md', md('name: Pstack Codex Engineering\ndescription: "Role-scoped pstack engineering team for Paperclip: plan, implement, independently verify and review, then deliver."\nslug: pstack-codex-engineering\nschema: agentcompanies/v1\nversion: 0.1.0\nlicense: MIT\nauthors:\n  - name: Yifan Liu\ngoals:\n  - Deliver verified changes with explicit role ownership and durable handoffs\n  - Preserve independent review and behavioral verification before delivery\nincludes:\n' + roles.map(r => `  - agents/${r.slug}/AGENTS.md`).join('\n'), `# Pstack Codex Engineering\n\n复用已有工程组织的角色分工，按职责分配 pstack 技能。主管 → 架构 → 实现 → 独立验证与审查 → 交付；Knowledge 按需复盘。所有角色默认 Codex。测试 Agent 不在包中。项目仓库与公司连接由安装目标配置，包中不包含实例 ID、凭据或主机路径。\n\nGenerated from [pstack-claude](https://github.com/michael-denyer/pstack-claude) with the company-creator skill from [Paperclip](https://github.com/paperclipai/paperclip).\n`));
await write('teams/engineering/TEAM.md', md('name: Pstack Engineering\ndescription: Role-scoped engineering delivery with independent quality gates\nslug: pstack-engineering\nmanager: ../../agents/engineering-orchestrator/AGENTS.md\nincludes:\n' + roles.filter(r => r.manager).map(r => `  - ../../agents/${r.slug}/AGENTS.md`).join('\n'), 'All specialists report to Engineering Orchestrator. Knowledge is on-demand; test agents are excluded.'));
await write('.paperclip.yaml', 'schema: paperclip/v1\nagents:\n' + roles.map(r => `  ${r.slug}:\n    adapter:\n      type: codex_local\n    runtime:\n      heartbeat:\n        enabled: false\n`).join(''));
await write('package.json', json({ name: 'pstack-paperclip', version: '0.1.0', private: true, type: 'module', license: 'MIT', scripts: { validate: 'node scripts/validate.mjs', 'build:payload': 'node scripts/build-payload.mjs' }, engines: { node: '>=20' } }));
await write('.gitignore', 'node_modules/\n.artifacts/\n.local/\n.env\n.env.*\n*.key\n*.pem\n');
await write('LICENSE', `MIT License\n\nCopyright (c) 2026 Yifan Liu\n\n` + (await fs.readFile(path.join(source, 'LICENSE'), 'utf8')).split('Permission is hereby granted')[1].replace(/^/, 'Permission is hereby granted'));
console.log(json({ root, commit, roles: roles.length, skills: skillNames.length + 2, upstreamFiles: records.length }));
