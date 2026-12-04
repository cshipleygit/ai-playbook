---
title: "Put the model in one node, not the whole workflow"
summary: "If you already know the steps, write them as ordinary code or workflow nodes. Give the model only the step that needs judgment, with a short list of tools and nothing it can write with."
project: "switchboard + pokepipe"
date: 2026-12-01
updated: 2026-12-02
tags: [agents]
tools: [n8n, langgraph, python]
---
## The problem

When I started building agent workflows, the pull was to describe the whole job to a model and let it work out the steps: poll for new work, skip what's already done, draft, wait for approval, write. That's less to build, but the model then decides things I already know the answer to. And a model that decides when to write can be talked into writing.

Most of these steps don't need judgment. They need to run, in order, every time.

## The setup

Two systems of mine, built differently:

- **An n8n workflow** that triages new tickets (the [n8n triage example](https://github.com/cshipleygit/switchboard/tree/main/examples/n8n-triage) in switchboard). Its export has 32 nodes.
- **pokepipe,** a Python pipeline that turns pack-opening videos into short posts. Its default engine is a state machine, and a second engine runs the same stages as a LangGraph graph.
- **Me:** decided up front which step gets a model, and which steps never do.

## The loop

1. **Me:** write out every step of the job, with no model in mind.
2. **Me:** mark the steps where the right answer can't be written in advance. Those are the only candidates for a model.
3. **Code or workflow:** everything else is an ordinary node or function: triggers, polling, checks, branching, waiting, the write.
4. **AI:** gets the marked step, a short tool list (read-only where possible) and a limit on turns.
5. **Code:** checks the model's output before anything acts on it.

## A real example

**The n8n workflow.** Of its 32 nodes, one is the AI agent, plus its model and one tool connection. The rest are plain nodes:

- a schedule trigger, and a pause that waits for a person
- 7 code nodes, 4 conditions and 3 stop-with-error nodes
- 7 data-table nodes, used for a circuit breaker and for remembering what has been drafted

The agent drafts one note. Code checks its citations. A person approves. A separate step re-reads the ticket and writes. The model never sees a write tool. See [Put the human approval where the model can't reach it](../guardrails/approval-the-model-cant-reach.md).

**pokepipe.** The default engine, `watch/runner.py`, is 92 lines: a list of stages (set up, detect, review, collect, narrate, render) and a step function that runs the one the job is up to. Only narration calls a model (Claude Opus 5.5), to write the script, and a checker looks at the script before it's kept. A failed stage is recorded and can be retried from that stage.

**Where I did add a framework.** The graph engine runs the same stage functions as nodes in a LangGraph graph. What it adds:

- a SQLite checkpoint after every node, so a restart carries on where it stopped
- review as a real `interrupt()`, not a status the runner polls
- a recovery node, a small agent that looks for cards detection missed (see [Use an agent for the gaps](agent-for-the-gaps.md))

The recovery agent only exists in the graph engine. The default state machine doesn't run it.

## What works

- **One model step, in plain sight.** In the workflow export, the agent is one node I can point to.
- **The deterministic parts run without a model.** I can test the polling, the checks and the write with stand-ins and no model bill. See [Prove the plumbing with stand-ins](../habits/stand-ins-then-one-real-run.md).
- **The same stage functions under both engines.** Moving to a graph changed how stages are scheduled and resumed, not what they do.
- **Add a framework for a named reason.** The graph engine is there for checkpoint-resume, a true interrupt and the agent node. If I can't name the feature, I don't add it.
- **Failures are recorded, not hidden.** Both systems write a failure to a log or job file, and the n8n flow has its own error workflow.

## Gotchas

- **The default engine has no recovery agent.** Anyone running only the state machine gets none of that behaviour. I only offer it with `--engine graph`.
- **Two engines is more to maintain.** Both have to stay in step with the shared stage functions.
- **I haven't measured whether the graph engine is more reliable.** It adds features. This entry doesn't claim it's better.
- **Polling multiplies side effects.** A workflow that runs every five minutes needs a way to stop itself, which is why the n8n flow has a circuit breaker.

## The code

- [`triage.json`](https://github.com/cshipleygit/switchboard/blob/main/examples/n8n-triage/workflows/triage.json) in switchboard: the 32-node workflow, with one AI Agent node
- [`watch/runner.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/watch/runner.py) in pokepipe: the 92-line state machine
- [`graph/pipeline.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/graph/pipeline.py): the same stages as a LangGraph graph, with SQLite checkpoints and review as an `interrupt()`

## When not to use this

- Open-ended work where the steps can't be known in advance, like research or exploring an unfamiliar system. There an agent loop is the right tool, as in [AI as an exploratory tester](ai-exploratory-tester.md).
- One-shot calls with nothing to orchestrate.
