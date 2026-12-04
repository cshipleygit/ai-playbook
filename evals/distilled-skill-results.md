---
title: "What a distilled skill did for small local models"
summary: "A strong model solved training tasks, then wrote a short how-to skill from its own runs. Given that skill, three small local models went from about 1 in 10 held-out tasks to about 1 in 3. It didn't help everywhere, and most of what it fixed was the models not finishing."
project: "Eval harness"
date: 2026-12-01
tags: [evals, agents]
tools: [ollama, mcp, python]
---
## The problem

Small open-weight models are cheap to run on my own GPU, but on multi-step agent tasks with real tools they mostly fail. A frontier model handles the same tasks well and costs money on every run. The question I wanted answered with numbers: if the frontier model writes down how it did the work, once, does a small model do better with that text in its prompt?

The method behind the numbers is in three other entries: [the train/test split and leak scanner](held-out-tasks-and-leak-checks.md), [the judge check that failed](validate-your-llm-judge.md), and [the spend cap](../guardrails/rules-in-code.md).

## The setup

- **Tasks:** four families of admin tasks on a developer instance, done through an MCP server. 17 held-out test tasks in all (five in one family, four in each of the others), each graded by re-querying the instance afterwards.
- **Teacher:** Claude Opus 5.5, at high effort, ran the training tasks only. Its traces were distilled into one skill per family, about 1,300–1,400 tokens each, and every skill passed the leak scanner before any test run.
- **Students:** gemma4:12b, qwen3.5:9b and qwen3.5:4b through Ollama on an RTX 3060, each with a 32K context.
- **The same loop for everything compared:** same prompt template, same tool subset per family, same turn limit, with every setting saved in the trace.
- **Runs:** each student ran every test task 3 times without the skill and 3 times with it (51 runs per model and condition). Opus ran each test task twice as the ceiling.
- **Me:** approved the split, the skills and every paid step.

## The loop

1. **AI:** run the teacher on training tasks and save the traces.
2. **AI:** distil one skill per family from those traces, and record which traces, which model and which prompt made it.
3. **Code:** scan every skill for test-task text. A skill that hasn't passed can't be used.
4. **AI:** run every student on every test task, with and without the skill, and grade each run against the instance.
5. **Code:** clean up after every run, and check nothing was left behind.
6. **Me and AI:** report every counted run. Only harness errors are re-run, and they're listed.

## The results

Success on the 17 held-out tasks, as of 2026-12-01:

| Model | Without the skill | With the skill |
|---|---|---|
| gemma4:12b | 7 of 51 (14%) | 17 of 51 (33%) |
| qwen3.5:9b | 5 of 51 (10%) | 18 of 51 (35%) |
| qwen3.5:4b | 6 of 51 (12%) | 14 of 51 (27%) |
| Claude Opus 5.5 (ceiling) | 32 of 34 (94%) | |

- **Most of the baseline failure was not finishing.** Without the skill, 29 student runs overflowed their context; with it, 6. On the first family, 28 of 45 no-skill runs hit a limit, against 10 of 45 with the skill, and none of the runs that overflowed succeeded.
- **The skill made the 12B model faster and cheaper to run.** Its mean tool calls fell from 17.8 to 9.9 per task, its mean run time from 118 s to 52 s, and its GPU energy per run from 5.0 to 2.1 Wh.
- **It didn't help everywhere.** One family stayed close to zero for every student: 0 of 36 runs without the skill, 2 of 36 with it. In another, the 12B model did worse with the skill (2 of 12, then 0 of 12).
- **Size didn't order the students.** With the skill, the 4B did no worse than the 9B on the first family, so these runs make no claim about size.
- **Cleanup held.** In the batch of 216 runs on the last three families, the cleanup check found nothing left behind after any counted run.
- **Cost.** The whole project has spent $12.90 on the API, by the ledger. Student runs are local.

## What works

- **Report counts, not just rates.** "17 of 51" tells you how much to trust it. "33%" doesn't.
- **Measure the ceiling with the same loop.** Opus at 94% under the same limits shows the tasks are doable, so a small model's failure is the model's, not the harness's.
- **Look at why runs fail, not just whether.** The overflow counts explain the result better than the success rates do: the skill mostly stopped the models wandering until they ran out of room.
- **Say where it didn't work.** The family that stayed near zero is part of the result.

## Gotchas

- **Small samples.** Four or five test tasks per family give wide intervals. For the 12B and 4B models, the 95% intervals with and without the skill overlap; only the 9B's don't.
- **Upper bound, not a final rate.** The LLM judge for the one fuzzy part [failed its fresh-case check](validate-your-llm-judge.md), so these come from exact checks only, and the true success rate can only be lower.
- **The test environment can spoil a task.** A record already on the developer instance overlapped one test task and caused Opus's only failure on the first family. I report the result with that task in, and the version without it only as a sensitivity check.
- **Some failures are the runtime's.** 9 runs ended when Ollama couldn't parse the model's tool call. They count as failures.
- **Not finished.** Ablations (the full tool catalogue, a smaller context, the skill loaded as a tool, thinking off) are still running, and the write-up isn't done.

## When not to use this

- When the task has no stable procedure to write down. A skill can't teach judgment the teacher didn't show in its traces.
- When you can't grade the result exactly. Then fix the grader before you trust any success rate.
