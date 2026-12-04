---
title: "Keep the test tasks out of everything that teaches the model"
summary: "If a how-to skill is written from material that includes the test tasks, the test measures memory, not skill. Fix the split first, and make a script, not my discipline, enforce it."
project: "Eval harness"
date: 2026-12-01
updated: 2026-12-02
tags: [evals]
tools: [python, ollama]
---
## The problem

My question was whether a small local model does better on an agent task when it's handed a short skill file distilled from a stronger model's runs. The risk is easy to miss: if any detail of a test task slips into the skill, the small model can look good for the wrong reason. A task's distinctive names or values only have to appear once.

With an AI agent writing the skills and me pasting things into the same chat, a slip is likely.

## The setup

- **A split file** (`split.yaml`) listing which tasks are train and which are test. It changes only with a row in the decisions log.
- **Teacher runs and distillation** use train tasks only.
- **A leak scanner** (`leakcheck`) that reads the test tasks and the answer keys, then searches a skill for their distinctive strings, any 8-word span copied from a test prompt, and answer values that don't also appear in train tasks.
- **A reviewed list of public values** per task family, so ordinary platform vocabulary doesn't count as a leak.
- **Me:** approve the split, and the public-values list.

## The loop

1. **Me:** approve the train and test split before any run.
2. **AI:** run teacher runs with Claude Opus 5.5 on train tasks only.
3. **AI:** distil one skill per task family from those traces, recording the trace ids, the model and a hash of the prompt in a provenance file.
4. **AI:** run the leak scanner. Any hit fails, and a skill that hasn't passed can't be used on test tasks.
5. **AI:** run the small models on the held-out tasks, with and without the skill, under the same loop and limits for every model.
6. **AI:** never delete or re-run a result to improve a number. Only harness errors are re-run, and they're listed.

## A real example

- All four skills passed the scan with 0 hits across their test tasks.
- The runner itself refuses a skill that hasn't passed. I didn't have to remember.
- The scan caught a false alarm in an early version: a skill naming valid category values was flagged, because the vocabulary was in a test answer. The fix was a reviewed list of public values, not a weaker scan.
- I also keep one rule that no tool can enforce: don't paste test-task text into the chat while a skill is being written. A session that has seen test results doesn't revise skills. A fresh session does, from train data only.

## What works

- **A check with a non-zero exit code.** "Passed leakcheck" is recorded in the provenance file next to the skill.
- **Versions, never edits.** A changed skill is a new version, so every result points at exactly the text that produced it.
- **Same loop for everything compared.** Same prompt template, tools and limits, with every setting saved in the trace.
- **Report null results as plainly as wins.** With the skill, the 4B model did no worse than the 9B, so these runs show no size ordering.

## Gotchas

- **The scan finds copies, not ideas.** A skill can still teach the shape of a test task without repeating its words.
- **Four or five test tasks per family is small.** The intervals are wide and I say so.
- **A leaked skill is useless afterwards.** You can't un-see it, so the split has to be right at the start.

## When not to use this

- Exploration where you aren't reporting a number to anyone.
- Skills written by hand with no training data behind them. A review is simpler.
