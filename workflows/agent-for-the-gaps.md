---
title: "Use an agent for the gaps, not the whole job"
summary: "A cheap, deterministic stage does most of the work. A model agent runs only on what's left over, with narrow tools, a turn limit, and a person still reviewing what it suggests."
project: "pokepipe"
date: 2026-12-01
updated: 2026-12-02
tags: [agents, computer-vision]
tools: [langgraph, python]
---
## The problem

My video pipeline recognises Pokémon cards in pack-opening videos using CLIP embeddings on a local GPU. It's fast and finds nearly everything. A few cards slip through: two near-identical cards, a card shown only briefly, a reverse-holo copy that looks like a repeat. A person can fix them, but finding them means rewatching the video.

Handing the whole job to a model would cost more and be harder to trust. The gaps are a small, well-defined problem.

## The setup

- **Detection:** CLIP matching on the GPU, calibrated and tested (see [Calibrate on one video, then try someone else's](../evals/calibrate-then-try-someone-elses-footage.md)).
- **A recovery agent:** Claude Opus 5.5 at medium effort, in a LangGraph tool loop through the official SDK, that runs only on packs that came up short.
- **Tools that call no model:** a pack overview, a GPU rescan of one time window with loose thresholds, a check of whether candidate cards fit the pack's slot order, and a way to submit findings. Scans and turns are capped: at least 8 scans and 14 turns, more when more packs are short.
- **Only scores and names reach the model.** It never sees frames.
- **Me:** review every suggestion.

## The loop

1. **Code:** find the packs that don't have the expected number of cards.
2. **AI:** read the pack overview, rescan a window, check that a candidate fits the slot layout, and call `submit_findings`.
3. **Code:** stop the agent at its turn limit (an edge in the graph), and check the budget before every call.
4. **Code:** write suggestions into the review as pending pulls with an "agent: missed card?" badge. They never enter a review that has already started.
5. **Me:** keep, reject or correct each one.

## A real example

On a 9-pack, 90-card video from a creator's phone, the reviewer had added 3 missed cards by hand:

- an uncommon that lost a near-tie to a rarer card by 0.009
- a card that was clear on a rescan of its window
- a reverse-holo copy of a card already in the pack, wrongly merged as a repeat

The agent suggested all 3, 0 wrong, in 5 turns for $0.13.

**Across four reviewed videos** (280 cards, each confirmed by a person), the detector alone found 260. With the agent's suggestions it was 277: recall went from 92.9% to 98.9%. The agent made 17 suggestions, all correct, at $0.13–$0.33 per video. It still missed 3 cards on a 12-pack booster box, one of them a second copy of a card already in its pack.

**The fixed limits didn't scale.** 8 scans and 14 turns suited a 9- or 10-pack box. On the 12-pack booster box, with 9 short packs, the agent ran out of scans before it reached pack 10. The limits now grow with the number of short packs, two rescans each, with the old values as the floor.

The first end-to-end run through the graph found a fault. The agent put two cards that were held up together in the wrong order. The scan now reports when each candidate first and last appears, and the agent is told to time its suggestions from the first appearance.

## What works

- **Deterministic first, model second.** The agent sees a small, bounded problem.
- **Narrow tools.** It can rescan a window and check a slot. It can't edit a result.
- **Limits that live in code.** The turn limit is a graph edge, and the budget check is [in code, not in the prompt](../guardrails/rules-in-code.md).
- **Fail soft.** If the agent fails, the failure is written down and the video carries on to review.
- **Score it against what people confirmed.** `recover eval` counts the cards a person added, and counts rejected suggestions as wrong.

## Gotchas

- **I designed the tools on the first video.** 3 of 3 on the footage you tuned on is encouraging, not proof. The later videos were the real test, and the newest still had 3 misses.
- **A suggestion a reviewer keeps is a weaker label** than a card they added themselves, so I report them separately.
- **Ordering is a separate skill from finding.** It found the cards and still got the order wrong once.
- **Limits tuned on one input break on a bigger one.** Scale them with the size of the problem, and keep the tested values as the floor.

## The code

In [pokepipe](https://github.com/cshipleygit/pokepipe):

- [`recover/agent.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/recover/agent.py): the LangGraph tool loop, with the turn limit as an edge
- [`recover/evidence.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/recover/evidence.py): the tools, none of which call a model
- [`recover/service.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/recover/service.py): the limits, and writing suggestions into a new review

The limits that grow with the problem, from `service.py` (docstring left out):

```python
BASE_SCANS = 8
SCANS_PER_SHORT_PACK = 2
TURNS_PER_SHORT_PACK = 2
TURNS_OVERHEAD = 6  # overview, layout checks, find_cards and submit around the scans


def scaled_limits(n_short: int, settings: AgentSettings) -> tuple[AgentSettings, int]:
    scans = max(BASE_SCANS, SCANS_PER_SHORT_PACK * n_short)
    turns = max(settings.max_turns, TURNS_OVERHEAD + TURNS_PER_SHORT_PACK * n_short)
    return replace(settings, max_turns=turns), scans
```

## When not to use this

- When the first stage already finds everything you need. The wider rule is in [Put the model in one node](model-in-one-node.md).
- When there's no person to review the suggestions. The agent's output should be a draft.
