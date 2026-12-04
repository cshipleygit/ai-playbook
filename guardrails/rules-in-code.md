---
title: "Put the guardrail in code, so no session can forget it"
summary: "A rule in a prompt is a request. A check in the code that every call goes through is a guarantee. For money, the target system, secrets and sign-ins, I put the rule in both places, and the code is the one I trust."
project: "Eval harness + switchboard"
date: 2026-12-01
updated: 2026-12-02
tags: [guardrails, cost]
tools: [claude-code, python]
---
## The problem

My coding agents work in sessions that start with no memory, often overnight, and some of them can reach things that cost money or can't be undone: a paid model API, a live instance of a system, a credentials file. An agent told "stay under $10" or "only use my developer instance" can lose the instruction between sessions, read it more loosely than I meant, or simply make a mistake. A runaway loop costs the same whether anyone intended it or not, and one mistyped URL sends a "test" somewhere real.

## The setup

- **A project rules file** (CLAUDE.md) that every session reads first. It says what must never happen.
- **One door for each risk, in code.** Every paid call goes through a ledger. Every request to the instance goes through one client that checks the host first. Nothing calls around them.
- **A second guard outside the code** where one exists: a spend limit on the API workspace itself.
- **Me:** approve any paid step after seeing an estimate, and do every sign-in myself.

## The rules, and where each one lives

| Rule | In the prompt | In the code |
|---|---|---|
| Stay under the budget | "Hard cap $50"; ask before any paid step | The ledger refuses a run if spent plus the worst-case estimate would pass the cap |
| Only touch my developer instance | "The only instance you may ever contact" | Every script hard-checks the host before sending anything |
| Never read the secrets | "Don't `cat`/Read `.env`" | Config holds references like `env:SN_PASSWORD`, never values |
| One failed sign-in, then stop | "After one 401, stop and ask the owner" | After a rejected password the server sends no more sign-in requests until it's restarted |
| Clean up what you create | "Test records use the prefix `[switchboard-verify]`" | The seed script only changes records with the prefix, and checks it again on every record it gets back |

## The loop

1. **AI:** estimate the worst case for a paid step (turn limit × maximum tokens, capped per run) and show it.
2. **Me:** say yes or no.
3. **Code:** check spent plus estimate against the cap before the first call and before each one after, and check the host before every request.
4. **Code:** record the real cost from the usage each response reports, and warn near the cap.
5. **AI:** update the budget line in the plan before ending the session.

## A real example

- **A $50 cap in an eval project's spec,** a warning at $35 and a $1.50 ceiling per run. The ledger showed $12.90 spent after all four task families had teacher runs, distilled skills and test runs.
- **My own limit moved, and the code followed.** I started at $10, then raised it to $20 for the whole project. The old number stayed in the plan for a while, so the plan's status block now says which one is current.
- **The overnight instruction.** I told the agent, "Don't ask, just do it… just don't go above $10." It read that strictly, so the whole ledger stays at or below $10, not just the last batch, and its overnight script checked the ledger before every run.
- **A second project, the same pattern.** My video pipeline refuses to start a paid call that would pass $1 per video, and caches voice audio by content hash so re-renders cost nothing.
- **Refusals tested with no network at all.** The script that serves the n8n example refuses a non-development instance, the wrong auth type, the wrong permission tiers and a missing token. Each refusal was checked offline: it exited with an error and sent nothing.
- **Cleanup checked by query.** After one milestone's write checks, a final query found 0 records with the test prefix.

## Some rules can only live in the prompt

Not everything can be enforced. In switchboard, the agent may not open any other ServiceNow MCP codebase, only the official docs, and if it's unsure where something came from it stops and asks. In the eval project, nobody pastes test-task text into a chat where a skill is being written. No code can check either one. I keep those rules short, write them where every session reads them, and don't pretend they're guarantees.

## What works

- **One door per risk.** A cap only holds if there's one place to enforce it.
- **Estimate before you spend.** The agent shows a number I can say yes to.
- **Real cost from the response,** not from a guess.
- **A second guard the code can't undo.** The workspace limit still holds if the ledger has a bug.
- **Test the refusals first, offline.** Prove the script says no before it ever has the chance to say yes.
- **A prefix makes cleanup a query,** not a memory exercise.
- **Tests never call the paid API.**

## Gotchas

- **A cap in code doesn't cover a script that bypasses it.** One command ran judge calls without checking the ledger, so I wrote the limit into the plan next to it.
- **Estimates run both ways.** The first judge calibration round cost $0.26 against an estimate of $0.12.
- **Don't let the cap become a reason to skip a check.** A failed judge check needed a re-run that wouldn't fit under $10 without my approval. That was the right outcome: it asked.
- **The prefix only protects you if every write path checks it,** not just the search that found the record.
- **Decide leftovers out loud.** When I chose to leave a few test records on the instance for good, the plan recorded that it was my call, so no later session tries to "clean them up".
- **Relaxed rules need a note to put them back.** Same lesson as in [growing permissions one rule at a time](agent-permissions-by-addition.md).

## The code

The eval project is private, but the same pattern is public in two places:

- [`narration/service.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/narration/service.py) in pokepipe: the per-video budget
- [`scripts/pdi-n8n-serve.ts`](https://github.com/cshipleygit/switchboard/blob/main/scripts/pdi-n8n-serve.ts) in switchboard: the refusals, checked offline before the server starts

The whole budget check, from `service.py`. Every paid call passes its estimate through it first:

```python
@dataclass
class Budget:
    usd: float = 1.0
    force: bool = False

    def check(self, ledger: CostLedger, estimate: float, what: str) -> None:
        if self.force or ledger.total + estimate <= self.usd:
            return
        raise BudgetError(
            f"{what} (~${estimate:.3f}) would take this video to "
            f"${ledger.total + estimate:.3f}, over the ${self.usd:.2f} budget. "
            "Shorten the scripts, or pass --force."
        )
```

## When not to use this

- A one-off script you run by hand and watch.
- Local models, where the cost is time and electricity.
- A sandbox you rebuild from scratch every day. The host check is still worth the two lines.
