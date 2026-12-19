---
type: dbms
title: Generate answers with Ollama and cite sources
weight: 70
nextstep: ai-search/application-integration
toc: true
description: Send the model only verified database results. Check the documents and paths cited in the answer.
aliases:
  - /dbms/ai-search-graphrag/ollama/
  - /dbms-9.0/ai-search-graphrag/ollama/
---

{{< dbms_since "v9.0.0" >}}

## Before connecting a language model {#before-connecting-a-language-model}

1. Learn to read document IDs and versions in the [SQL-only search](/dbms/ai-search/graph-search/). This exercise uses a separate dataset.
2. Your application calls the model. Decide where to run it and which data it can receive.
3. If the response conflicts with its supporting documents, show the source text and withhold the answer.

## Example Environment {#example-environment}

Your application makes separate requests to Ollama for **embeddings and answers**. The [CPU embedding example](/dbms/ai-search/document-rag/) produces evidence and a prompt. Here you also pass the retrieved passages to the generation model and review the answer and its citations.

{{< dbms-path "Review evidence before publication" "Check the source against the specification" "Prepare embeddings" "Human review" "Load the practice database" "Verify answers and citations" >}}

**The exercise runs on DBMS 9.0.** The English and Japanese TAG documents in this download cover version 8.7.0. They cannot substantiate features introduced in 9.0 or procedures for servicing actual pumps. You can start here without running the `M89_DOCS`, `M89_RAG`, or `M89_G_` exercises.

## Installing the Example {#installing-the-example}

[Download the GraphRAG example package](/assets/dbms/en/9.0/graph-rag-example.zip)

Set the [connection variables](/dbms/ai-search/getting-started/#preparing-the-connection). You need Python 3.10 or later and the [Python SDK wheel](/dbms/connect/python/#installation) for 9.0. If your wheel has a different filename, substitute its absolute path.

```bash
export M89_PYTHON_WHEEL="$MACHBASE_HOME/3rd-party/python3-module/machbaseapi-2.5-py3-none-any.whl"
unzip graph-rag-example.zip
cd graph-rag-example
python3 -m venv .venv
. .venv/bin/activate
python -m pip install "$M89_PYTHON_WHEEL"
python -m pip install .
```

Install Ollama separately. Check that the service is available at `http://127.0.0.1:11434` on the computer running the application. The following commands download models. Make sure downloads are allowed and sufficient disk space is available.

```bash
ollama pull bge-m3:latest
ollama pull qwen3.5:9b
```

The example runs with the following configuration.

| Contents | Default or role |
|---|---|
| Ollama | http://127.0.0.1:11434 |
| Embedding | bge-m3:latest, 1,024 dimensions, L2 normalization |
| Answer generation | qwen3.5:9b, context length 32,768 tokens |
| Data | 26 TAG source documents, 13 in English and 13 in Japanese, with relationship assertions linked to the source text |
| Database objects | Five dedicated `GRRAG_` tables, separate from the earlier `M89_G_` tables |
| Default cache | graph-rag-cache |

By default, `prepare` compares `semantic_assertions.json` with the hashes and quotations from the sources. This checks file and quotation integrity. A person must separately approve the meaning of each relationship. Preparation **leaves human review pending**.

Adding new documents does not complete the ontology. When a source changes, review the corresponding assertions again.

LLM proposals from `rebuild-ontology --propose` stay in DRAFT or REVIEW. Before publication, a person must check the proposed relationships against the sources.

## Test the model and database connections {#test-the-model-and-database-connections}

Run these commands in the example directory. The program reads environment variables beginning with `GRAPH_RAG_`. Copy the connection values from the `M89_` variables you set earlier. Be sure to provide the target port and password.

```bash
export GRAPH_RAG_CACHE="$PWD/graph-rag-cache"
export GRAPH_RAG_HOST="$M89_HOST" GRAPH_RAG_PORT="$M89_PORT" GRAPH_RAG_USER="$M89_USER"
export GRAPH_RAG_PASSWORD="$M89_PASSWORD"
machbase-graph-rag doctor
```

`doctor` checks available models, embedding dimensions, a response from the generation model, and database connectivity. Expect 1,024 dimensions. `doctor --models-only` skips the database check. If the output says `DB: NOT_RUN`, you still need to check the database connection.

## Prepare and review the data {#prepare-and-review-the-data}

```bash
machbase-graph-rag prepare
machbase-graph-rag export-review --output graph-rag-cache/review
machbase-graph-rag verify
```

`prepare` caches the sources, relationships, and embeddings. `verify` checks the review results and writes `graph-rag-cache/verification.json`. The exit code is 2 if either `integrity` or `semantic_quality` differs from `PASS`. Complete the source checks and human review before loading the data.

| Generated review template | Save your review as |
|---|---|
| `semantic-review-template.csv` | `semantic-review.csv` |
| `edge-review-template.csv` | `edge-review.csv` |
| `alias-review-template.csv` | `alias-review.csv` |

On `NOT_REVIEWED`, copy the templates in the cache directory to the names above. Keep any existing review files. Compare the exported HTML with the sources. Record `PASS` or `FAIL` in `verdict`, the reviewer's name in `reviewer`, and the reasons in `notes` for each item. Run `machbase-graph-rag verify` again. Testing the database integration is a separate step.

## First load and restart {#first-load-and-restart}

In a fresh practice environment, run `init` only when all five `GRRAG_` tables are absent. If any already exist, start with `status`.

```bash
machbase-graph-rag init
machbase-graph-rag load
machbase-graph-rag status
```

| State | Next action |
|---|---|
| Load complete, `ready` is true and state is `LOADED` | Start `chat`. You can reuse the existing data. |
| Interrupted in `LOADING` | Some rows may remain. Compare the cache with the database and retry in a separate practice environment. |
| Conflicting dataset or preexisting objects | Keep the existing data. Changing the cache directory leaves the database tables intact. Check the connection target too. |

If the same data and row count are already loaded, the program skips the operation. It does not overwrite the database with a different dataset. Check access to the session storage path to protect questions and quoted material.

## Check questions and citations {#check-questions-and-citations}

```bash
machbase-graph-rag chat --save-session graph-rag-cache/session.jsonl
```

Start with a question the source addresses, such as “What does BASETIME do in a TAG table?” Use `/sources` and `/source S1` to inspect the cited text and its location. Then try “When was the bearing in P-101 replaced?” That information is absent. Check that the answer acknowledges insufficient evidence.

Each question runs through the following steps.

1. LLM question interpretation and concept candidate extraction
2. Question embedding
3. Exact name and alias lookup plus concept Hybrid search
4. Relationship traversal and document candidate Hybrid search
5. Lookup of approved assertions and current sources
6. Selection of relevant assertions, with an extra lookup of surrounding SQL example context when needed
7. The LLM writes a natural-language answer from the assertions, conditions, and sources
8. Check answer status and citations and try one correction if needed

Each stage reports its start and completion, elapsed time, cumulative time, and the overall total. Long stages report elapsed time every five seconds. Find the same timing data in `/trace` and the saved session's `timing` field.

Database search accounts for only part of these eight stages. Use the full elapsed time when reporting end-to-end RAG latency.

| Chat command | Feature |
|---|---|
| /sources, /source S1 | Evidence list for the answer and the selected source |
| /graph, /concept ID | Connection paths and the concepts, relationships, and origins in the DB |
| /trace, /status | Query analysis, SQL, bindings, timings, and load state |
| /mode direct, graph, hybrid | Direct search, graph candidate search, or direct search as a fallback when the graph result is empty |
| /policy context, taxonomy | Context relationships only, or taxonomy relationships as well |
| /clear, /quit | Reset or end the conversation |

`/mode hybrid` is **an application policy** that falls back to direct search when graph candidates are empty. The SQL function `HYBRID_SEARCH` **ranks passages** by combining vector and text search. Apply the same user and document permissions during a fallback.

There are two answer states. When the program cites evidence and writes a natural-language answer the state is CITED; when the evidence is insufficient it is INSUFFICIENT.

The program checks that the cited IDs and source SQL statements actually exist and do not contradict the observed ranges. That is not a certification that everything in the answer is semantically correct.

Expanding to taxonomy relationships with `/policy taxonomy` can widen the candidate set considerably by going through a shared CLASS, so use it deliberately. The default, `/policy context`, does not expand every node merely because it shares a class.

## Search Plans and Performance Comparison {#search-plans-and-performance-comparison}

Compare search paths by mode on the same loaded dataset. The pump question below illustrates the differences in retrieval. The supplied TAG manuals cannot establish how to service a real pump.

```bash
machbase-graph-rag explain 'How do I check pump vibration?' --mode graph
machbase-graph-rag explain 'How do I check pump vibration?' --mode graph --full
machbase-graph-rag benchmark 'How do I check pump vibration?' --output graph-rag-cache/benchmark
```

`explain --full` runs the search for real. `benchmark` stores the first and repeated runs, p50, p95, and the execution plan for direct, graph, and hybrid. Because each mode covers a different candidate range, compare the returned evidence and paths as well as the time.

DB search time is not the total time through question interpretation, embedding, and LLM answer generation. Check overall response latency together with the per-step times in `/trace`.
