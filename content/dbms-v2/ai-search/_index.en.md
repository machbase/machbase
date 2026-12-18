---
type: dbms-v2
title: AI and vector search
weight: 100
toc: true
original: /dbms/ai-search-graphrag/
description: Find specific words, passages with similar meanings, or manuals for components linked to a device.
nextstep: ai-search/getting-started
---

{{< dbms_since "v9.0.0" >}}

A vibration alarm goes off on pump P-101. The operator needs maintenance records containing the equipment ID and relevant passages from the component manual. Machbase 9.0 Standard uses SQL to search text, vectors, and relationships stored in TRANSACTION tables. Your application can show the matching passages with their source locations or pass authorized passages to a language model to generate an answer.

## What question do you want to answer? {#what-question-do-you-want-to-answer}

{{< v2-lab "retrieval" "Choose a search method for your question" >}}

- For a **specific equipment code**, start with [keywords and indexes](/dbms-v2/ai-search/search-indexes/).
- To find **similar incidents described in different words**, sort by [vector distance](/dbms-v2/cookbook/manual-search/).
- When the question combines **a part name and a description of symptoms**, use [hybrid search](/dbms-v2/cookbook/hybrid-search/) to combine both signals.
- When the answer depends on **parts connected to the equipment**, narrow the candidates with [graph traversal](/dbms-v2/cookbook/graph/).

{{< v2-figure "rag" >}}

## Start without a model {#start-without-a-model}

Try [fixed numeric vectors](/dbms-v2/ai-search/getting-started/) to see how the search works. These examples demonstrate ranking with known values. For real maintenance documents, [split the text into chunks and embed them](/dbms-v2/ai-search/document-rag/) before evaluating language understanding.

## Choose the exercise you need {#choose-lab}

The prefixes `89_` in filenames and `M89_` in table names identify the exercises. The examples use **Machbase 9.0**. You can run each exercise separately.

| Goal | Set up once | Repeat as needed |
|---|---|---|
| Compare keyword, vector, and hybrid rankings | Load six rows into `M89_DOCS` with [89_quickstart.sql](/dbms-v2/ai-search/getting-started/#run-first) | [Search SELECT statements](/dbms-v2/ai-search/getting-started/#repeat) |
| Check paths and evidence | Create five `M89_G_` tables with [89_graph_setup.sql](/dbms-v2/ai-search/knowledge-model/#setup) | [Recursive queries](/dbms-v2/ai-search/recursive-sql/) and [relationship search](/dbms-v2/ai-search/graph-search/) |
| Compare documents and questions using the same model | Run `load` in [89_rag.py](/dbms-v2/ai-search/document-rag/) to create `M89_RAG` | Run `ask` for a question and `status` to check indexes |
| Try code for inserting and retrieving vectors | Your [choice of SDK](/dbms-v2/ai-search/application-integration/#sdk-vector) and `M89_SDK` | Repeat the query only. Reinserting the same ID causes a primary key conflict. |
| Generate answers and check citations | The [Ollama example](/dbms-v2/ai-search/ollama/) and five separate `GRRAG_` tables | `status` and `chat` |

The fixed values for `M89_DOCS`, `M89_G_`, and `M89_SDK` require no model download. For `M89_RAG`, the Python process computes embeddings on the CPU. The `GRRAG_` example sends questions and data to an Ollama service. Even if the two models return vectors of the same dimension, verify the dataset and embedding space before comparing them.

When finished, follow the [cleanup instructions for your exercise](/dbms-v2/ai-search/troubleshooting/#cleanup).

## Show relationships and supporting evidence {#show-relationships-and-supporting-evidence}

{{< v2-path "Graph SQL execution order" "[Prepare data](/dbms-v2/ai-search/knowledge-model/#setup)" "[Run recursive queries](/dbms-v2/ai-search/recursive-sql/)" "[Check the starting nodes](/dbms-v2/ai-search/graph-search/#seed)" "[Retrieve evidence](/dbms-v2/ai-search/graph-search/#evidence)" >}}

In production, filter on document state and site permissions from the start of the search. Before calling an external model, check which parts of internal documents may be shared. Verify the citations in the response against the original locations.

## Contents {#contents}

| Section | Content |
|---|---|
| [Get started](/dbms-v2/ai-search/getting-started/) | Search overview, supported environments, and a model-free SQL exercise |
| [Search methods and indexes](/dbms-v2/ai-search/search-indexes/) | Search methods, distance, indexes, and permission filters |
| [Build RAG with your own documents](/dbms-v2/ai-search/document-rag/) | Real embeddings, document loading, search, and RAG |
| [Model concepts, relationships, and evidence](/dbms-v2/ai-search/knowledge-model/) | Five tables for aliases, relationships, and supporting text |
| [Traverse relationships with recursive SQL](/dbms-v2/ai-search/recursive-sql/) | Iteration, deduplication, cycles, depth, and paths |
| [Search with GraphRAG](/dbms-v2/ai-search/graph-search/) | Concept search, relationship candidates, Hybrid search, and reading results |
| [Generate answers with citations using Ollama](/dbms-v2/ai-search/ollama/) | Example installation, answer generation, citations, and path checks |
| [Connect an application](/dbms-v2/ai-search/application-integration/) | VECTOR binding per language and a recursive Python example |
| [Operations and performance](/dbms-v2/ai-search/operations/) | Transactions, execution plans, memory, backup, and restore |
| [Troubleshooting and cleanup](/dbms-v2/ai-search/troubleshooting/) | Error diagnosis, quality evaluation, and cleaning up exercise objects |
