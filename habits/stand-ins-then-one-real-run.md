---
title: "Prove the plumbing with stand-ins, then do one real run and write down what it missed"
summary: "Test each layer of an AI workflow with something fake in its place, then run the whole thing once for real. Afterwards, list what the real run never exercised, so \"it worked\" means exactly what it says."
project: "switchboard"
date: 2026-12-01
updated: 2026-12-02
tags: [testing]
tools: [n8n, mcp]
---
## The problem

The [n8n triage example](https://github.com/cshipleygit/switchboard/tree/main/examples/n8n-triage) in switchboard has a lot of moving parts: a Docker container reaching a server on my PC, two MCP servers, a ServiceNow instance, a paid model, an approval form and an error workflow. When a run like that fails, it's hard to tell which part broke. And every real run costs model calls and touches a real instance.

## The setup

- **Throwaway stand-ins:** a dummy network listener, a server with a made-up config and a throwaway token, a stand-in MCP server, a stand-in model
- **A throwaway n8n container** for the risky checks, separate from the one I use
- **Me:** the real runs with the real model and my developer instance

## The loop

1. **AI:** test the network path with a dummy listener. No instance, no credentials.
2. **AI:** test the server's sign-in rules from inside the container with a made-up config. No instance contact.
3. **AI:** test the workflow's own logic, like the circuit breaker and the citation check, in a throwaway n8n with stand-ins.
4. **Me and AI:** run the read path end to end with the real server and instance, but a stand-in model.
5. **Me:** one run with the real model.
6. **AI:** write down what that run didn't exercise, in the plan and in the README.

## A real example

- **Network, with nothing real behind it.** A dummy listener on my PC's loopback address proved the container could reach it as Docker's host name, and that my Wi-Fi and WSL addresses refused connections.
- **Sign-in rules, with no instance.** Against the real server with a made-up config: no token gave 401, a wrong token gave 401, and an unlisted host header gave 403.
- **Workflow logic, with stand-ins.** The circuit breaker was checked for a sign-in failure at the poll and during triage: one row recorded, and later runs stopped before any call. The citation check was checked with drafts that should pass and drafts that should fail.
- **The real model, once.** Claude Opus 5.5: five model calls and seven tool steps, no API errors.
- **What it missed.** That run never produced the case where n8n replays the model's thinking between tool calls. So the plan says "not exercised" and the README lists it under limitations as untested, not ruled out, with what to do if it shows up.

## What works

- **One new real thing per step.** When something fails, there's one suspect.
- **Stand-ins keep the cheap failures cheap.** No model bill and no instance traffic until the logic is right.
- **"Not exercised" belongs in the README,** not just in my head. Anyone who runs it later knows where the edges are.

## Gotchas

- **Stand-ins can agree with your bugs.** A stand-in model returns what you told it to. The real run is still required.
- **A passing real run proves the paths it took.** It says nothing about the branches it skipped.
- **Throwaway means throwaway.** Use a separate container and volume, so a test can't change the setup you rely on.

## The code

The example's [README](https://github.com/cshipleygit/switchboard/blob/main/examples/n8n-triage/README.md#limitations) lists what the real run didn't exercise, under Limitations.

## When not to use this

- A single API call you can just try.
- Workflows with no paid or real system behind them, where the real run is as cheap as the stand-in.
