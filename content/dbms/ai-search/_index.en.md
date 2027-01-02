---
type: dbms
title: AI and vector search
weight: 100
toc: true
description: Find specific words, passages with similar meanings, or manuals for components linked to a device.
nextstep: ai-search/getting-started
aliases:
  - /dbms/ai-search-graphrag/
  - /dbms-9.0/ai-search-graphrag/
---

{{< dbms_since "v9.0.0" >}}

**Full-text search** matches words in a document. **Vector search** compares lists of numbers,
called vectors, that represent a question and passages of text. An **embedding** model produces
these vectors so that similar meanings can be close together.

A vibration alarm goes off on pump P-101. The operator needs maintenance records containing the equipment ID and relevant passages from the component manual. Machbase 9.0 Standard uses SQL to search text, vectors, and relationships stored in TRANSACTION tables. Your application can show the matching passages with their source locations or pass authorized passages to a language model to generate an answer.

For a question about a shaking pump, match an equipment code such as `P-101` by keyword and use
vectors to find descriptions such as “increased vibration.” **Hybrid search** combines both
signals to rank results.

In **retrieval-augmented generation (RAG)**, the application gives retrieved passages to a
language model as evidence for an answer. **GraphRAG** also follows relationships, such as the
links between a machine and its parts, to locate evidence.

{{< dbms-figure "rag" >}}

For an outage, use SQL to narrow down [the load and error](/dbms/cookbook/it/), then search operating
notes for the message.
For [robot joints](/dbms/cookbook/robotics/), calculate numeric differences by step first.
Use vectors to retrieve related instructions.

## What question do you want to answer? {#what-question-do-you-want-to-answer}

{{< dbms-lab "retrieval" "Choose a search method for your question" >}}

- For a **specific equipment code**, start with [keywords and indexes](/dbms/ai-search/search-indexes/).
- To find **similar incidents described in different words**, sort by [vector distance](/dbms/cookbook/manual-search/).
- When the question combines **a part name and a description of symptoms**, use [hybrid search](/dbms/cookbook/hybrid-search/) to combine both signals.
- When the answer depends on **parts connected to the equipment**, narrow the candidates with [graph traversal](/dbms/cookbook/graph/).

## Start without a model {#start-without-a-model}

Try [fixed numeric vectors](/dbms/ai-search/getting-started/) to see how the search works. These examples demonstrate ranking with known values. For real maintenance documents, [split the text into chunks and embed them](/dbms/ai-search/document-rag/) before evaluating language understanding.

## Choose the exercise you need {#choose-lab}

The prefixes `89_` in filenames and `M89_` in table names identify the exercises. The examples use **Machbase 9.0**. You can run each exercise separately.

| Goal | Set up once | Repeat as needed |
|---|---|---|
| Compare keyword, vector, and hybrid rankings | Load six rows into `M89_DOCS` with [89_quickstart.sql](/dbms/ai-search/getting-started/#run-first) | [Search SELECT statements](/dbms/ai-search/getting-started/#repeat) |
| Check paths and evidence | Create five `M89_G_` tables with [89_graph_setup.sql](/dbms/ai-search/knowledge-model/#setup) | [Recursive queries](/dbms/ai-search/recursive-sql/) and [relationship search](/dbms/ai-search/graph-search/) |
| Compare documents and questions using the same model | Run `load` in [89_rag.py](/dbms/ai-search/document-rag/) to create `M89_RAG` | Run `ask` for a question and `status` to check indexes |
| Try code for inserting and retrieving vectors | Your [choice of SDK](/dbms/ai-search/application-integration/#sdk-vector) and `M89_SDK` | Repeat the query only. Reinserting the same ID causes a primary key conflict. |
| Generate answers and check citations | The [Ollama example](/dbms/ai-search/ollama/) and five separate `GRRAG_` tables | `status` and `chat` |

The fixed values for `M89_DOCS`, `M89_G_`, and `M89_SDK` require no model download. For `M89_RAG`, the Python process computes embeddings on the CPU. The `GRRAG_` example sends questions and data to an Ollama service. Even if the two models return vectors of the same dimension, verify the dataset and embedding space before comparing them.

When finished, follow the [cleanup instructions for your exercise](/dbms/ai-search/troubleshooting/#cleanup).

## Show relationships and supporting evidence {#show-relationships-and-supporting-evidence}

{{< dbms-path "Graph SQL execution order" "[Prepare data](/dbms/ai-search/knowledge-model/#setup)" "[Run recursive queries](/dbms/ai-search/recursive-sql/)" "[Check the starting nodes](/dbms/ai-search/graph-search/#seed)" "[Retrieve evidence](/dbms/ai-search/graph-search/#evidence)" >}}

In production, filter on document state and site permissions from the start of the search. Before calling an external model, check which parts of internal documents may be shared. Verify the citations in the response against the original locations.

## Contents {#contents}

| Section | Content |
|---|---|
| [Get started](/dbms/ai-search/getting-started/) | Search overview, supported environments, and a model-free SQL exercise |
| [Search methods and indexes](/dbms/ai-search/search-indexes/) | Search methods, distance, indexes, and permission filters |
| [Build RAG with your own documents](/dbms/ai-search/document-rag/) | Real embeddings, document loading, search, and RAG |
| [Model concepts, relationships, and evidence](/dbms/ai-search/knowledge-model/) | Five tables for aliases, relationships, and supporting text |
| [Traverse relationships with recursive SQL](/dbms/ai-search/recursive-sql/) | Iteration, deduplication, cycles, depth, and paths |
| [Search with GraphRAG](/dbms/ai-search/graph-search/) | Concept search, relationship candidates, Hybrid search, and reading results |
| [Generate answers with citations using Ollama](/dbms/ai-search/ollama/) | Example installation, answer generation, citations, and path checks |
| [Connect an application](/dbms/ai-search/application-integration/) | VECTOR binding per language and a recursive Python example |
| [Operations and performance](/dbms/ai-search/operations/) | Transactions, execution plans, memory, backup, and restore |
| [Troubleshooting and cleanup](/dbms/ai-search/troubleshooting/) | Error diagnosis, quality evaluation, and cleaning up exercise objects |
