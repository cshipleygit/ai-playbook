---
title: "Entry template"
---

Every entry is one markdown file with this front matter. The title and summary show at the top of the entry page and on the home page, so the body starts at "The problem".

```yaml
---
title: "Entry title"
summary: "One or two sentences: what this is and why it's worth doing."
project: "pokepipe"        # or switchboard, Eval harness, ServiceNow work, Prompt
date: 2026-12-02           # first written
updated: 2026-12-02        # optional: last real change to the content
tags: [evals, guardrails]  # techniques
tools: [python, mcp]       # tools and platforms
---
```

Add the entry to a section in `_data/home.json` so it appears on the home page, then run `node tools/sync-readme.mjs` to update the lists in README.md.

## The problem
What I was trying to do, and why the obvious approach wasn't enough.

## The setup
Tools, models, and what access each one has.

## The loop
The steps in order. Say who does each one: me or the AI.

1.
2.
3.

## A real example
What happened when I used it, with the numbers. Every number comes from the project's own files or logs. Sanitize work examples: no system names, record IDs, people, or internal system details.

## What works

-

## Gotchas

-

## The code
For entries from a public project: links to the files on GitHub, and a short excerpt when a few lines are the whole pattern. Quote the code exactly.

## Prompts I use
Link to `prompts/` or include a short one here.

## When not to use this

-
