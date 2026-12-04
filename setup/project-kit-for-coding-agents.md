---
title: "A project kit that lets coding agents carry a big build across many sessions"
summary: "Three files (the rules, the spec and a living plan) let a fresh agent session pick up a large project without me re-explaining it, keep every session to one milestone, and keep the reasons for every decision where the next session will find them."
project: "switchboard"
date: 2026-12-01
updated: 2026-12-02
tags: [planning]
tools: [claude-code]
---
## The problem

[switchboard](https://github.com/cshipleygit/switchboard), my open-source MCP server, went from an empty folder to a v1.0.0 release with 116 tools in about nine days. That was 34 milestones and many separate agent sessions: some on my PC, some in parallel worktrees, some in the cloud. I've since reused the same kit on a Python eval harness.

Every session starts with no memory. I'm on a usage-limited plan, so a session that spends its first hour re-reading docs or re-deciding something is expensive. A session that drifts into "while I'm here" changes is hard to review. And when the plan changes mid-way, which it always does, the reasons end up scattered across chats unless something holds them.

## The setup

- **CLAUDE.md:** the rules every session follows. Read PLAN.md first, work on one milestone only, use the model and effort the plan recommends, and update the plan before ending. It also holds the [rules that are also enforced in code](../guardrails/rules-in-code.md) and "commit only when the owner asks".
- **SPEC.md:** what to build, in MUST and SHOULD language. It has a table of the primary sources each part relies on, [verify tags](../thinking/tag-assumptions-prove-them-first.md) for anything unconfirmed, and its own changelog. A spec change needs my approval through a short proposal file.
- **PLAN.md, the living plan:** a Status block at the top, then every milestone with its size (S, M or L), the recommended model and effort, a checklist, and Files: and Verify: lines. Below that: the verification tables, a Decisions log with a reason on every row, and Handoff notes for the next session.
- **CHANGELOG.md:** what changed, for people.

## The loop

1. **Me:** answer the scoping questions. **AI:** write SPEC, PLAN and CLAUDE.md as milestone zero, after confirming the official docs for every core API.
2. **Me:** start a session on one milestone, with the model and effort the plan names.
3. **AI:** read PLAN.md, then CLAUDE.md, then only the SPEC sections its milestone cites.
4. **AI:** build, test and run the milestone's checks.
5. **AI:** before ending, update the checklist, the Status block, the verification tables, the Decisions log and the Handoff notes, each with a date. Say what wasn't done.
6. **Me:** review, then ask for the commit.

## What makes the plan useful later

- **The top is always current.** The Status block says where things stand today, even when the milestones below describe earlier attempts. A session reads that first.
- **Rejected alternatives, with the reason.** This is the section that saves the most time later. It stops the next session from "fixing" something back.
- **Dated updates instead of deletions.** When the approach changes, the old step stays, marked as superseded, with the date.
- **Evidence, not "verified".** Every claim about the system cites what was checked: a record, a command and its output, a script line. The chat disappears; the plan doesn't.
- **Failures recorded.** "The first version left the field blank because…" is the most useful line six months later.

## A real example

- **Model per milestone.** The plan puts Claude Opus 5.5 at high effort on the core, security, test-framework and final review milestones, and Claude Sonnet 5.5 at medium effort on routine modules, tests and docs. I decided that once, while I could see the whole project.
- **Parallel worktrees.** Three milestones ran at the same time in separate worktrees. Each one left the Status block alone for the merge and listed its "merge hot spots", the shared files like the tool index, in its handoff note.
- **Spec changes go through me.** Letting the n8n container reach the server through Docker's host name started as a proposal file. I approved it, it became a spec changelog row, and only then was it built.
- **Reasons survive.** The Decisions log had 142 rows at v1.0.0. One reads: a wrong password is sent once, not on every tool call, because of account lockout. No later session undid that.
- **A cloud session read a stale plan.** My PC copy was ahead of GitHub, and cloud sessions clone GitHub. The first one read an old Status block and started on the wrong milestone; I stopped it before it changed anything. The second one found the plan saying the previous milestone was done, while that milestone's files weren't on GitHub. Because every milestone has a Files: line, it checked, found them missing, and stopped to ask instead of rebuilding a file blind. I pushed the files, it built the milestone on a branch, and I ran the live checks on my PC.

## What works

- **Read order keeps the context small.** Plan first, rules second, only the spec sections that matter.
- **Put the model choice in the plan.** Nobody has to guess per session.
- **A reason on every decision.** The next session can see why, so it doesn't undo it.
- **Handoff notes say what's not done.** "Not committed" and "not run against the instance" are the most useful lines in them.
- **Check files, not claims.** Have the agent confirm that the files a milestone depends on exist in the copy it has.
- **Push the plan and the code together** before handing off to a session on another machine. A plan that says "done, not committed" is true on one machine only.

## Gotchas

- **The plan gets long.** Mine passed 1,100 lines. The Status block has to stay current, or a session reads old history as the current state.
- **The Status block is where parallel sessions collide.** Leave it for the merge.
- **"Next milestone" is ambiguous across machines.** Name the milestone in the request.
- **Old code blocks rot.** A plan that quotes code goes stale when the live version changes. Mark it ("the live version adds…") or link to the file instead.
- **The plan isn't the source of truth for the system.** Before a release, check the real thing, not what the plan says about it.

## The code

switchboard's kit is public: [`CLAUDE.md`](https://github.com/cshipleygit/switchboard/blob/main/CLAUDE.md), [`SPEC.md`](https://github.com/cshipleygit/switchboard/blob/main/SPEC.md) and [`PLAN.md`](https://github.com/cshipleygit/switchboard/blob/main/PLAN.md), including the Decisions log and the Handoff notes.

## Prompts I use

- [Implementation plan instruction](../prompts/implementation-plan-instruction.md), for a single change that doesn't need the whole kit.

Starting a new project from the kit, roughly:

```text
Start a new project that follows the same project structure and working
conventions as my <project> (CLAUDE.md, PLAN.md, SPEC.md, CHANGELOG).
Do not read or copy <project>'s code.
```

## When not to use this

- A project of a few sessions. One CLAUDE.md is enough.
- A single fix. Use the implementation plan prompt above instead.
