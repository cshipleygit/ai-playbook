---
title: "Check your LLM judge on fresh cases before you report its numbers"
summary: "A judge that agrees with you on the cases you tuned it on can still fail on new ones. Set the bar in advance, test on cases it hasn't seen, and if it fails, report only what the exact checks can prove."
project: "Eval harness"
date: 2026-12-01
tags: [evals, llm-judge]
tools: [python, ollama]
---
## The problem

I was measuring whether small local models do better on agent tasks when they're given a short how-to skill written from a stronger model's runs. Most of what I grade is exact: was the record linked, was the right record cited. One part isn't: the quality of the written findings note. For that I used an LLM judge with a rubric.

A judge is another model, and it can be wrong in ways that look confident. If I report its scores without checking it, the headline number is only as good as a guess.

## The setup

- **Judge:** Claude Sonnet 5.5 with a rubric and structured output. It never sees which model produced the answer or which condition (skill or no skill) it ran under. I avoided Claude Opus 5.5 as judge because it was also the teacher, and models tend to prefer their own style.
- **Labels:** pass or fail on each case, written by me.
- **A bar, written into the spec before the first run:** 10 of 12 on the calibration cases, and 5 of 6 on fresh ones.

## The loop

1. **Me:** label 12 outputs pass or fail.
2. **AI:** run the judge on the same 12. Compare.
3. **Together:** where we disagree, fix the rubric or the evidence the judge sees, then re-run.
4. **Me:** label 6 new outputs the judge has never been compared on, before it scores them. Pick them with a recorded seed, and say in advance which runs are excluded.
5. **AI:** score the 6. If it misses the bar, no judge number gets reported.
6. **Together:** if the check fails, report from exact checks only, label every table "exact checks only", state the agreement the judge reached, and say the success rate is an upper bound.

## A real example

- **Calibration passed, and it flattered me.** The first round was 6 of 12, the second 9 of 12, and the third 12 of 12. But all three relabels came after I'd read the judge's reasons, and my labelling file never showed me the evidence the judge was given. So the 12 of 12 wasn't blind.
- **Fresh cases failed, twice.** The first check agreed on 2 of 6, the second on 3 of 6, against a bar of 5.
- **Some of it was my setup, not the judge.** Times were shown in a display format, a record the note cited wasn't in the evidence, several notes in one run confused what was graded, and the labelling file mixed the note with context that wasn't meant to be graded.
- **After seeing the reasons I said, "I concur with the judge."** That didn't change the result. Agreement after the explanation isn't a blind check, so the check stayed failed.
- **What I reported.** Exact checks only, with the agreement stated on every table. The spec was changed, with my approval, to allow exactly that. The note's quality is listed as unmeasured.

## What works

- **Fix the bar before you look.** "10 of 12, then 5 of 6" can't be moved afterwards to fit the result.
- **A fresh check beats a re-check.** Calibration cases are the ones you tuned on.
- **Keep the judge blind to condition and model.**
- **Say what a failed check costs you.** Writing the fallback into the spec made the failed check a result, not a crisis.
- **Put the evidence the judge sees in front of the human labeller too.** Otherwise you're comparing two different tasks.

## Gotchas

- **Seeing the judge's reasons ruins a label.** If you want agreement, label first.
- **A passing check on one family doesn't carry to the next.** The rubric and evidence are part of what you validated.
- **An upper bound is still useful.** It says the true rate isn't higher, and it's honest about being only that.
- **Judge calls cost money,** so a re-calibration needs to fit the budget. See [Put the guardrail in code](../guardrails/rules-in-code.md).

## When not to use this

- When every check is exact. Then there's no judge to validate.
- Throwaway comparisons where being wrong costs a minute.
