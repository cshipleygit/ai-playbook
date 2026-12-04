---
title: "Tag every assumption, and prove it before code relies on it"
summary: "When an agent writes a spec, have it mark every behaviour it hasn't confirmed. Then confirm each one, read-only, on the real system before any code depends on it. The spec stops pretending to know things."
project: "switchboard"
date: 2026-12-01
updated: 2026-12-02
tags: [verification, planning]
tools: [mcp, n8n]
---
## The problem

Any tool built on someone else's platform depends on details the docs don't always state. For my ServiceNow MCP server that meant field names, query operators and the shape of a result. A model writing a spec fills those gaps with confident guesses, and the guesses look exactly like the facts.

The same goes for other tools. Building the n8n example, I needed to know what n8n's MCP Client node does when a tool returns an error, and how the AI Agent node shapes its intermediate steps. Nothing I'd read said for sure.

## The setup

- **SPEC.md** marks anything unconfirmed with `[verify on a PDI]`, and Docker or n8n behaviour with `[verify at Mxx]`, naming the milestone that has to settle it
- **PLAN.md** has a table of platform facts verified on my developer instance, and a verification table with one row per tool (116 rows)
- **Read-only check scripts** that only run against my developer instance

## The loop

1. **AI:** tags every unconfirmed behaviour while writing the spec.
2. **AI:** before the milestone that relies on it, confirms it read-only on the instance, or in the tool's own source code, and records what it found with the date.
3. **AI:** if the fact is different, writes a spec change proposal. **Me:** approve it or not.
4. **AI:** writes code that depends on it only after that.

The rule in CLAUDE.md is one line: anything marked `[verify on a PDI]` "must be confirmed (read-only) before code relies on it, and recorded in PLAN.md."

## A real example

- **A query operator.** The n8n poll finds test incidents with a "starts with" query on the short description. That was tagged, then checked: with the New state filter only the new test incident came back, and a prefix that matched nothing returned 0.
- **Fields that weren't there.** One milestone's check confirmed the real field names on a handful of developer tables, and found three of them have no `active` field. The spec's field names were corrected through an approved proposal before that code shipped.
- **Read the source, then prove it.** "Does n8n's MCP Client node fail on a tool error?" was tagged for the approval milestone. The agent read n8n's source: from node version 1.1 it throws. Then I proved it in a run: I deleted the test incident while the approval form waited, pressed Approve, and the re-read failed with "not found" and wrote nothing.
- **"Not exercised" is a result.** When a real run never produces the case a tag asks about, the tag stays open and the README says so. See [Prove the plumbing with stand-ins](../habits/stand-ins-then-one-real-run.md) for the one that's still open.

## What works

- **Tag, don't guess.** A visible tag costs nothing. A hidden guess costs a debugging session later.
- **Tie each tag to a milestone.** Then it has an owner and a deadline.
- **Record the date and the evidence,** not just "verified".
- **Write down what you couldn't test.** A reader can then decide whether that gap matters to them.

## Gotchas

- **Tags pile up if nobody owns them.** The milestone link is what makes them get cleared.
- **Reading the source is evidence, not proof.** I still ran the failure case.
- **Verified once isn't verified forever.** A platform upgrade can change a fact. The date tells you how old it is.

## The code

In switchboard, [`SPEC.md`](https://github.com/cshipleygit/switchboard/blob/main/SPEC.md) carries the `[verify on a PDI]` tags, and [`PLAN.md`](https://github.com/cshipleygit/switchboard/blob/main/PLAN.md) has the table of verified platform facts and the per-tool verification table.

## When not to use this

- Throwaway prototypes where a wrong guess costs a minute.
- Behaviour you can test in seconds anyway. Then just test it.

Related: [From plausible to verified](../workflows/plausible-to-verified.md) is the same idea for a single fix.
