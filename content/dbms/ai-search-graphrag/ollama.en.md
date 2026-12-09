---
type: docs
title: '11.7 Building Evidence-Based Answers with Ollama'
weight: 70
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/ollama/
---

{{< dbms_since "v8.9.0" >}}

Connect a local Ollama to the DBMS and generate answers that cite their evidence. Run this
separately from the model-free SQL exercises in the previous sections.

## Installing the Example

[Download the GraphRAG example package](/assets/dbms-8.9/graph-rag-example.zip)

Prepare the connection environment variables from 11.1 and the DBMS 8.9 Python SDK. Install
Ollama, then run the following commands.

```bash
unzip graph-rag-example.zip
cd graph-rag-example
python3 -m venv .venv
. .venv/bin/activate
python -m pip install "$M89_PYTHON_WHEEL"
python -m pip install .
ollama pull bge-m3:latest
ollama pull qwen3.5:9b
```

The Ollama service must be running at `http://127.0.0.1:11434`.

The example runs with the following configuration.

| Component | Default or role |
|---|---|
| Ollama | http://127.0.0.1:11434 |
| Embedding | bge-m3:latest, 1024 dimensions, L2 normalization |
| Generation LLM | qwen3.5:9b, 32,768 context |
| Data | 26 bundled Korean and English TAG manual documents with a relationship spec checked against the sources |
| DB objects | Five dedicated tables prefixed `GRRAG_`, separate from the `M89_G_` exercise in the previous section |
| Default cache | graph-rag-cache |

The default `prepare` uses `semantic_assertions.json`, which has been checked against source
SHAs and exact citations. In other words, that spec is human-verified material.

Adding new documents therefore does not complete an ontology by itself. If you change the
documents, review the spec again.

The LLM proposals that `rebuild-ontology --propose` produces stay in DRAFT and REVIEW state and
are never published automatically. Before publishing, a person confirms that the sources and
relationships are correct.

Run the following in the example directory. This program uses only its own `GRRAG_` objects, so
it works whether or not you cleaned up the `M89_G_` exercise from the previous section. It also
never overwrites an existing `GRRAG_` namespace or another snapshot automatically.

```bash
export GRAPH_RAG_CACHE="$PWD/graph-rag-cache"
export GRAPH_RAG_HOST="$M89_HOST" GRAPH_RAG_PORT="$M89_PORT" GRAPH_RAG_USER="$M89_USER"
export GRAPH_RAG_PASSWORD="$M89_PASSWORD"
machbase-graph-rag doctor
machbase-graph-rag prepare
machbase-graph-rag export-review --output graph-rag-cache/review
machbase-graph-rag verify
# If the review is not finished, exit code 2 and NOT_REVIEWED are reported.
# Run init and load below against an empty GRRAG_ namespace.
machbase-graph-rag init
machbase-graph-rag load
machbase-graph-rag chat --save-session graph-rag-cache/session.jsonl
```

If `verify` returns `NOT_REVIEWED`, copy `semantic-review-template.csv`,
`edge-review-template.csv`, and `alias-review-template.csv` in the cache directory to
`semantic-review.csv`, `edge-review.csv`, and `alias-review.csv`.
Compare the review HTML against the sources, record `PASS` or `FAIL` in each item's `verdict`,
the reviewer in `reviewer`, and the reason in `notes`, then run `verify` again.
Load only material that passed review.

Each question runs through the following steps.

1. LLM question interpretation and concept candidate extraction
2. Question embedding
3. Exact name and alias lookup plus concept Hybrid search
4. Relationship traversal and document candidate Hybrid search
5. Lookup of approved assertions and current sources
6. Selection of relevant assertions, with an extra lookup of surrounding SQL example context when needed
7. The LLM writes a natural-language answer from the assertions, conditions, and sources
8. Answer state and citation checks, with one correction pass when needed

The program reports the start and completion of each step, its elapsed and cumulative time, and
the total time. For long steps it shows progress every five seconds. The same values appear in
`/trace` and in the timing of a saved session.

DB search is only part of those eight steps. Do not report DB search time as the total RAG
response time.

| Chat command | Function |
|---|---|
| /sources, /source S1 | Evidence list for the answer and the selected source |
| /graph, /concept ID | Connection paths and the concepts, relationships, and origins in the DB |
| /trace, /status | Query analysis, SQL, bindings, timings, and load state |
| /mode direct, graph, hybrid | Direct search, graph candidate search, or direct search as a fallback when the graph result is empty |
| /policy context, taxonomy | Context relationships only, or taxonomy relationships as well |
| /clear, /quit | Reset or end the conversation |

There are two answer states. When the program cites evidence and writes a natural-language
answer the state is CITED; when the evidence is insufficient it is INSUFFICIENT.

The program checks that the cited IDs and source SQL statements actually exist and do not
contradict the observed ranges. That is not a certification that everything in the answer is
semantically correct.

Expanding to taxonomy relationships with `/policy taxonomy` can widen the candidate set
considerably by going through a shared CLASS, so use it deliberately. The default,
`/policy context`, does not expand every node merely because it shares a class.

## Search Plans and Performance Comparison

With the same loaded data, inspect the path taken by each search mode.

```bash
machbase-graph-rag explain '펌프 진동 점검 절차는?' --mode graph
machbase-graph-rag explain '펌프 진동 점검 절차는?' --mode graph --full
machbase-graph-rag benchmark '펌프 진동 점검 절차는?' --output graph-rag-cache/benchmark
```

`explain --full` runs the search for real. `benchmark` stores the first and repeated runs, p50,
p95, and the execution plan for direct, graph, and hybrid. Because each mode covers a different
candidate range, compare the returned evidence and paths as well as the time.

DB search time is not the total time through question interpretation, embedding, and LLM answer
generation. Check overall response latency together with the per-step times in `/trace`.
