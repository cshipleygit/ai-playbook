---
title: "Put the human approval where the model can't reach it"
summary: "If an agent drafts something and a person approves it, the write has to happen in plain code the model never touches, with the exact text the person saw. Otherwise \"human in the loop\" is a line in a prompt, not a guarantee."
project: "switchboard"
date: 2026-12-01
updated: 2026-12-02
tags: [guardrails, human-in-the-loop, agents]
tools: [n8n, mcp]
---
## The problem

I wanted an n8n workflow that triages new support tickets. An AI agent reads the ticket and similar records, drafts a work note, and a person approves it before anything is written. My ticketing system happens to be ServiceNow, but nothing in this pattern depends on it.

The obvious build gives the agent a write tool and tells it to wait for approval. That depends on the model doing what it's told, while it reads record text that other people wrote. Record text can contain instructions. A model that reads it shouldn't be able to act on it.

## The setup

- **[switchboard](https://github.com/cshipleygit/switchboard),** my open-source ServiceNow MCP server, run as two servers: a read-only one for the agent, and a second one, with its own port and token, that can only add notes. The workflow is its [n8n-triage example](https://github.com/cshipleygit/switchboard/tree/main/examples/n8n-triage).
- **n8n** in Docker: an AI Agent node running Claude Opus 5.5 (adaptive thinking, medium effort, at most 8 iterations), a Wait node with an approval form, and a plain MCP Client node for the write
- **A test instance of the ticketing system** (a ServiceNow developer instance), and only test incidents whose short description starts with a fixed prefix
- **Me:** the approver, and the one who ran every live check

## The loop

1. **Workflow:** every 5 minutes, looks for new test incidents and takes one per run, so one form answers for exactly one draft.
2. **AI:** drafts a triage note using four read tools: get an incident, search incidents, search knowledge, read an article. Its MCP connection has no write tool at all.
3. **Workflow:** checks the draft's citations in code (see [Check an AI draft in code before any judge sees it](check-drafts-in-code-first.md)).
4. **Workflow:** stores the incident's id and the draft text, then shows the draft on a form behind a sign-in and waits up to 24 hours.
5. **Me:** Approve or Reject.
6. **Workflow:** only if the form came back with exactly one answer and it's "Approve", it reads the incident again, checks it's the same record, still a test record, and doesn't already have this note in its latest 20 entries. Then it writes the stored text once, through the write server.

## A real example

On my developer instance, an approved run added exactly one work note and a rejected run ended without writing anything.

For the failure case, I deleted the test incident while the form was waiting and then pressed Approve. The re-read failed with "not found", nothing was written, and the error log said so. A stopped server and a wrong token also reached the error workflow instead of failing quietly.

## What works

- **Two endpoints, two tokens.** The agent can't call a write tool because its server doesn't have one. switchboard doesn't even register tools whose permission tier is off.
- **Freeze the text before the approval.** No model runs after the person approves, so the text they read is the text that's written.
- **Fail closed.** Reject, a timeout, a missing answer or anything unexpected ends the run with no write.
- **Re-read before writing.** Up to a day can pass between the draft and the approval. Check the target is still the record you think it is.
- **Write once, and treat a failure there as "maybe".** The write step runs once with no automatic retry. Its timeout is longer than the server's, so a slow write comes back as the server's "unknown outcome" error. The error log then says the note may or may not have been written and to check the incident before running again.
- **Escape what you show the approver.** The form shows the draft as plain text, and an over-long draft is refused.

## Gotchas

- **"Wait for approval" in a prompt isn't a gate.** If the model holds the write tool, the only thing between a record's text and a write is the model's judgment.
- **Polling multiplies sign-in failures.** Every poll is a new sign-in, and repeated wrong passwords can lock the account. After the first sign-in failure, a circuit breaker stops every later run until I reset it.
- **The approver has to find the form.** My version has no notification; the link sits in a data table. Add an email or chat step if anyone else approves.
- **It's slow on purpose.** One incident per run means a backlog of 10 takes about 50 minutes to draft.

## The code

In [switchboard](https://github.com/cshipleygit/switchboard):

- [`examples/n8n-triage/README.md`](https://github.com/cshipleygit/switchboard/blob/main/examples/n8n-triage/README.md): the setup, every live check, and the limitations
- [`workflows/triage.json`](https://github.com/cshipleygit/switchboard/blob/main/examples/n8n-triage/workflows/triage.json): the workflow export, with the re-read and the single write
- [`scripts/pdi-n8n-serve.ts`](https://github.com/cshipleygit/switchboard/blob/main/scripts/pdi-n8n-serve.ts): starts the two servers, and refuses a wrong instance, auth type, tiers or token

## When not to use this

- Read-only assistants that never write anything.
- High-volume, low-stakes writes where a person approving each one becomes the bottleneck. Run it in [shadow mode](../evals/shadow-mode-before-automating.md) first and let the numbers decide.
