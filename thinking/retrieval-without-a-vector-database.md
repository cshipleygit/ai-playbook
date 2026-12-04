---
title: "Retrieval doesn't have to mean a vector database"
summary: "Retrieval-augmented generation is two parts: fetch the right records, then generate from them. How you fetch depends on the data. In my projects it's been keyword queries through tools, and image embeddings, and in both the work is in checking what came back."
project: "switchboard + pokepipe"
date: 2026-12-01
updated: 2026-12-02
tags: [rag, computer-vision]
tools: [mcp, n8n, python]
---
## The problem

"RAG" usually brings to mind chunking documents, embedding them and querying a vector store. Two of my systems fetch things before a model writes, and neither works that way. I wanted to describe honestly what each one does, so I'd pick the right retrieval for the next one, not copy a diagram.

## The setup

- **A ticket triage agent** (an n8n workflow, Claude Opus 5.5). It calls search and read tools on a ServiceNow instance through [my MCP server](https://github.com/cshipleygit/switchboard), then writes a short triage note.
- **A video pipeline** ([pokepipe](https://github.com/cshipleygit/pokepipe)). It matches cards seen in frames against reference scans with CLIP embeddings on a local GPU. Models downstream get the results as data.
- **Me:** chose the retrieval for each, and checked it.

## The loop

1. **Decide what a "record" is.** For tickets it's a row with a stable number. For the video it's a reference card scan.
2. **Pick the retrieval that fits that data.**
3. **Return structure, not prose.** Records come back with IDs, fields and scores.
4. **Generate from what came back,** and tell the model what counts as evidence.
5. **Check the output against what was retrieved** before a person or a write sees it.

## A real example

**Keyword retrieval through tools.**
- The agent is told to read the incident, then search for related incidents and knowledge articles with "one or two keywords", then read the promising ones. It has 8 iterations and no write tool.
- The incident search is a text match (`LIKE`) on the short description, the description and the number. The knowledge search goes through the platform's Knowledge API and falls back to published articles in the table when the instance doesn't support it.
- I add no embeddings or reranking of my own. The agent chooses the queries, so what it retrieves depends on its keywords.
- The note must cite record numbers, and code checks that every cited number was returned by a tool call. See [Check an AI draft in code before any judge sees it](../guardrails/check-drafts-in-code-first.md).

**Embedding retrieval, with the models downstream.**
- Reference scans are embedded with CLIP and stored as normalised vectors. A frame crop's embedding is matched by cosine similarity on the GPU, top-k, with several vectors per card allowed and the best score kept.
- I measured the retrieval on its own. Embedding the whole card on both sides, instead of OpenCLIP's centre-crop, raised top-1 from 87.9% to 92.8% and top-5 from 93.7% to 99.5% on a synthetic benchmark.
- Basic Energy cards are in the index as decoys, so a reveal that best matches a decoy is dropped.
- A recovery agent then reads only scores and names from rescans and never sees frames. The script writer gets computed facts only. See [Use an agent for the gaps](../workflows/agent-for-the-gaps.md).

## What works

- **Match the retrieval to the data.** Records with IDs and searchable fields suit keyword and field queries. Images with no text need embeddings.
- **Return IDs.** Without them nothing can be checked.
- **Measure retrieval separately from generation.** Top-1 and top-5 on a benchmark told me the matcher needed fixing before any model got involved.
- **Include negatives.** The decoys stopped a common non-pull from being treated as a hit.
- **Treat retrieved text as data.** The agent's instructions say record text is written by other people and its instructions aren't to be followed. It also has no write tool, so a bad instruction in a record has nothing to act with. See [Put the human approval where the model can't reach it](../guardrails/approval-the-model-cant-reach.md).
- **Show the model only what it needs.** Scores and names, not frames.

## Gotchas

- **A keyword query finds the words you give it.** If the agent searches for "login" and the article says "sign-in", it won't come back.
- **The citation check proves a record was retrieved, not that it was the right one.** A real but irrelevant record passes.
- **Retrieval quality is barely measured.** The triage workflow has no retrieval score: I can say what it retrieves, not how often it misses a relevant article. The closest thing is two tasks in switchboard's [eval suite](../evals/guardrail-evals-for-an-mcp-server.md), run on a fake instance with synthetic data: find the open incident that matches a reported symptom, and answer from the knowledge base citing the current article, not an outdated one. That's two pass-or-fail tasks, not a recall number.
- **The agent's keywords are where recall gets lost.** The limit of "one or two keywords" keeps queries tight and also narrows them.

## The code

- [`src/tools/incident/read.ts`](https://github.com/cshipleygit/switchboard/blob/main/src/tools/incident/read.ts) and [`src/tools/knowledge/read.ts`](https://github.com/cshipleygit/switchboard/blob/main/src/tools/knowledge/read.ts) in switchboard: the keyword searches the agent calls
- [`cards/embeddings.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/cards/embeddings.py) and [`cards/index.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/cards/index.py) in pokepipe: the card embeddings and the GPU index

## When not to use this

- **A large pile of unstructured documents with varied wording.** That's where embeddings or a hybrid search are likely to beat keywords. I haven't built text retrieval of that kind, so I won't recommend a setup.
- **A short, fixed set of facts.** Put them in the prompt.
