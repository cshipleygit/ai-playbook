---
title: "Check an AI draft in code before any judge sees it"
summary: "Most of what's wrong with a model's draft can be caught by a few lines of code: a cited record that no tool returned, a line too long for its shot, a fact that isn't in the data. Run those free checks first, send failures back for a rewrite, and save the human or the AI judge for what code can't decide."
project: "switchboard + pokepipe"
date: 2026-12-01
updated: 2026-12-02
tags: [guardrails, rag, llm-judge]
tools: [n8n, python]
---
## The problem

Two of my systems have a model write something that gets published or written to a record: a triage agent that drafts a note on a support ticket, and a video pipeline that writes the narration for a short post. Both drafts look fluent and confident when they're wrong. A plausible record number is one of the easiest things for a model to invent, and a script line that's five words too long for its shot freezes the video.

An AI judge could check, but that's another model call, it costs money, and it can be wrong too ([mine failed its fresh-case check](../evals/validate-your-llm-judge.md)). Most of these checks don't need judgment. They need a set lookup or a word count.

## The setup

- **Facts with IDs.** The triage agent (Claude Opus 5.5) calls tools that return records with stable numbers. The video pipeline's script model (also Claude Opus 5.5) sees only computed facts, and every line it writes must anchor to a real pull ID, so it can't name a card that wasn't opened.
- **A code step right after the model.** For triage, a check in the n8n workflow (first a Code node, later a small custom node in the [switchboard repo](https://github.com/cshipleygit/switchboard/tree/main/n8n-node) with Accepted, Rejected and Sign-in Failed outputs). For the scripts, a critic in [pokepipe](https://github.com/cshipleygit/pokepipe).
- **A judge only for what's left.** pokepipe has an optional style judge (Claude Opus 5.5 at low effort) that may trigger a rewrite only on a major break of a written rule. Triage has a person instead.
- **Me:** decided what counts as a valid citation and which rules a script must keep.

## The loop

1. **AI:** writes the draft, with the IDs it relies on.
2. **Code:** checks it. For triage: collect the `number` of every record any tool call returned, then accept the draft only if the agent read the ticket itself, cites at least one record, and every cited number is in that set. For scripts: check the format, spoilers, facts (pack numbers, card names, rarities, "new" versus "duplicate") and timing (words per stretch of footage).
3. **Code:** a failing triage draft fails the run on purpose, so the error log records it. A failing script goes back to the writer with every problem listed, for up to two rewrites, and the attempt with the fewest problems is kept.
4. **Judge or person:** sees only drafts that passed.

## A real example

**Citations.** I moved the check from a Code node into its own n8n node and ran it on four synthetic items. One was accepted. Two were rejected: one cited a number that only appeared inside another record's text, and one hadn't read the ticket. One went out the Sign-in Failed output. The node has 34 tests, including 11 cases that run against both the node and the original Code node, so moving the logic couldn't quietly change what passes.

**Scripts.** Run over the 8 scripts already on disk, the free checks found that 7 broke at least one rule (timing 6, spoiler 3, a wrong fact 3), with no API calls. Live on two posts, run twice, 3 of 4 first drafts had a problem, mostly a line that overran the last stretch of footage, which would have frozen the final shot. All 4 kept scripts passed, each after at most one rewrite, at $0.09–0.18 per post. The style judge raised only minor notes and triggered no rewrites.

## What works

- **"A tool returned it" is the test, not "it appears somewhere".** Record text mentions other records. Counting those would let a guess through.
- **Anchor every claim to an ID.** It's what makes a cheap check possible at all.
- **Run the free checks first.** They're deterministic, they cost nothing, and they can run over everything already on disk.
- **Feed the failures back, all at once.** The rewrite gets every problem and the previous draft, not just "try again".
- **Keep the best attempt, not the last.** A rewrite can introduce a new problem.
- **Parity tests when logic moves.** The same cases run against the old and the new version.

## Gotchas

- **It proves the facts were in the context, not that the draft is right about them.** A real record can still be described wrongly. That's what the human approval is for.
- **A check can be wrong too.** One script flag on a pack number couldn't be re-checked, because the stored attempts didn't include their lines. They do now, so every flag can be audited, and the check now allows a line to refer back to another pack.
- **It depends on the shape of the model's output.** I confirmed the shape of n8n's intermediate steps before relying on it.
- **A custom node isn't the default.** The built-in version took a Code node and two IF nodes. I wrote that down as the gap before building the node, and I still left the original workflow on the Code node.

## The code

- [`citations.ts`](https://github.com/cshipleygit/switchboard/blob/main/n8n-node/nodes/SwitchboardCitationCheck/citations.ts) in switchboard: the citation check as a small n8n node
- [`parity.test.ts`](https://github.com/cshipleygit/switchboard/blob/main/n8n-node/test/parity.test.ts): the same cases run against the node and the original Code node
- [`narration/critic.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/narration/critic.py) and [`narration/writer.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/narration/writer.py) in pokepipe: the script checks and the rewrite loop

The heart of the citation check. Before this, the code has collected into `returned` the number of every record a tool call returned, but not numbers that only appear inside a record's text:

```ts
const citations = [...new Set((draft.match(pattern) ?? []).map((c) => c.toUpperCase()))];
const unknown = citations.filter((c) => !returned.has(c));

let reason = '';
if (authFailed) reason = 'ServiceNow sign-in failed during triage';
else if (draft === '') reason = 'the draft is empty';
else if (requireSubjectRead && !subjectRead) {
  reason = `the incident was not read with ${subjectTool}`;
} else if (requireCitation && citations.length === 0) reason = 'the draft cites no record';
else if (unknown.length > 0) {
  reason = 'the draft cites records no tool call returned: ' + unknown.join(', ');
}
```

## When not to use this

- Free-form writing with nothing to cite or measure.
- Sources without stable IDs. Fix the tools first, so they return records with numbers.
