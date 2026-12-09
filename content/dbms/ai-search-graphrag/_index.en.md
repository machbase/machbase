---
type: docs
title: '11. AI Vector Search and GraphRAG'
weight: 110
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/
---

{{< dbms_since "v8.9.0" >}}

Find documents with the vector, keyword, and Hybrid search in Machbase DBMS 8.9, then follow
relationships between concepts with recursive SQL to build answers backed by evidence. This
chapter uses TRANSACTION tables in Standard Edition.

## Reading Order

- Document search: 11.1 → 11.2 → 11.3
- Recursive SQL: 11.4 → 11.8
- GraphRAG: search basics → 11.4 → 11.5 → 11.6 → 11.7

```text
question → concept and alias search → relationship traversal → source candidates → Hybrid search → evidence and paths → LLM answer
```

The DBMS stores data, searches it, and traverses relationships. Splitting documents, running the
embedding model, and making the final LLM call are the application's responsibility.

## Chapter Contents

| Section | Content |
|---|---|
| [11.1 Getting Started](./getting-started/) | Search overview, supported environments, and a model-free SQL exercise |
| [11.2 Search Methods and Index Selection](./search-indexes/) | Search methods, distance, indexes, and permission filters |
| [11.3 Building Search and RAG on Your Own Documents](./document-rag/) | Real embeddings, document loading, search, and RAG |
| [11.4 Traversing Relationships with Recursive SQL](./recursive-sql/) | Iteration, deduplication, cycles, depth, and paths |
| [11.5 Modeling Concepts, Relationships, and Evidence](./knowledge-model/) | Five tables with aliases, relationships, and source evidence |
| [11.6 GraphRAG Search over Relationships](./graph-search/) | Concept search, relationship candidates, Hybrid search, and reading results |
| [11.7 Building Evidence-Based Answers with Ollama](./ollama/) | Example installation, answer generation, citations, and path checks |
| [11.8 Application Integration](./application-integration/) | VECTOR binding per language and a recursive Python example |
| [11.9 Operations and Performance Management](./operations/) | Transactions, execution plans, memory, backup, and restore |
| [11.10 Troubleshooting and Exercise Cleanup](./troubleshooting/) | Error diagnosis, quality evaluation, and cleaning up exercise objects |
