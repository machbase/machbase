---
type: dbms-v2
title: Diagnose missing results and incorrect citations
weight: 100
nextstep: cookbook/manual-search
toc: true
original: /dbms/ai-search-graphrag/troubleshooting/
description: Identify whether SQL missed the document or the model cited the wrong source in its answer.
---

{{< dbms_since "v9.0.0" >}}

## Where to investigate each symptom {#where-to-investigate-each-symptom}

| Symptom | Compare first |
|---|---|
| No search results | Source row, current document version, publication state, and user filter |
| Unexpected semantic ranking | Model, vector dimensions, distance metric, and exact search candidates |
| Answer cites another device | Starting node's knowledge base and path, plus the source passages sent to the model |

Record the [search results](/dbms-v2/cookbook/manual-search/) before sending them to the model. Keep them separate from the final answer to identify which step failed.

## When a practice table is missing {#when-a-practice-table-is-missing}

For `ERR-02025`, check the host, SQL port, `SELECT CURRENT_DATABASE()`, and table owner. Each exercise has its own setup file. Running the wrong one will leave the table missing.

| Missing object | Setup procedure |
|---|---|
| `M89_DOCS` | Run [89_quickstart.sql](/dbms-v2/ai-search/getting-started/#run-first) once in an empty practice database. |
| `M89_ACL` | The first exercise removes it. Recreate it in the [access-list exercise](/dbms-v2/ai-search/search-indexes/#search-only-passages-that-user-7-can-read). |
| `M89_RAG` | Check that `load` completed and run `status` in the [document embedding program](/dbms-v2/ai-search/document-rag/#running-the-steps-in-order). |
| `M89_G_NODE`, `M89_G_CHUNK`, and related tables | Create five tables and two BM25 indexes with the [graph setup SQL](/dbms-v2/ai-search/knowledge-model/#setup). |
| `M89_SDK` | Create the shared table once for the [SDK examples](/dbms-v2/ai-search/application-integration/#sdk-vector). |
| `GRRAG_` tables | For the [Ollama package](/dbms-v2/ai-search/ollama/), check `status` and the connection settings you used for its separate `init` and `load` steps. |

If reading `M89_BAK.SYS.M89_DOCS` gives `ERR-02839`, first compare the backup image path and alias in the [mount list](/dbms-v2/reference/system-catalog/vstorage-mount/). Leave the original table unchanged.

## Checks by error {#checks-by-error}

When an exercise does not behave as expected, find the symptom in the table below. Run the cleanup commands at the end only against objects you created in that exercise.

| Symptom | Check first |
|---|---|
| VECTOR or search syntax itself fails | Whether the server includes the feature, whether it is a Standard TRANSACTION table, and the host and port you actually connected to |
| Passing a sentence to TO_VECTOR fails | Embed the sentence into a numeric array with an external model first |
| Dimension or SPACE errors | Model output dimension, column dimension, SPACE literal, and the same revision and normalization |
| NORMALIZE or COSINE zero-vector errors | Empty or failed embeddings, preprocessing, and vectors made only of zero padding |
| INDEX_NOT_READY | Check the BM25 state and LAST_ERROR. A WAIT timeout does not cancel the build |
| AUTO chose Exact, or changing PROBES has no effect | Use EXPLAIN FULL to confirm whether the B-tree Exact path was taken |
| CPU and disk usage rise after ingestion | Check BUILD_PHASE, PENDING, training, REBUILD, and free space |
| Documents from another site are returned | Whether tenant and ACL conditions are inside the search function's FILTER |
| Rows come back but none answer the question | A top-K hit can lack support for the answer. Inspect the evidence and the rule for withholding an answer when evidence is insufficient. |
| Vector is not a constructor, or the enum is missing | Check the actual path to the latest SDK and the local package |
| The client cannot receive a VECTOR converted to a numeric ARRAY | Check the target ARRAY's declared bound and the connection's ARRAY extension negotiation |
| Model loading takes a long time for every question | This is how a new CLI process behaves. A service reuses one model instance |
| Table or PK conflicts on a rerun | Check the state left by the previous exercise. Clean up only the M89_ objects you created, by name |

### Two Ways to Measure Search Quality {#two-ways-to-measure-search-quality}

**ANN Recall@K** shows how well the index reproduces Exact results. Compare Exact Top-K with the AUTO result under the **same model, query vector, filter, and snapshot**.

Let E be the exact result IDs and A the AUTO result IDs. Recall is `|A∩E|/|E|`.
If E is empty, report N/A. Measure latency under identical conditions from execution through the last fetch.

Evaluate **whether the documents actually answer the question** separately. Even a Recall@K of 100% can leave a question unanswered if the embeddings, chunk boundaries, or reference answers are unsuitable.

- Fix the expected evidence and source for each question **before** running the search.
- Check Hit@K, missing evidence, and questions that have no correct answer.
- Choose settings with development questions, and confirm them with a separate evaluation set.
- If you added ground-truth evidence after seeing the results, do not report that score as a held-out evaluation.

<a id="cleanup-ref"></a>

### Clean Up {#cleanup}

Keep the tables to rerun most searches. Only when starting over, check names and owners with `SHOW TABLES;` in `machsql`. Drop **only the objects you created**. `IF EXISTS` cannot protect another practice table of the same name.

- This command drops only `M89_RAG` from the **Python document embedding exercise**. Check `M89_HOST`, `M89_PORT`, and `M89_USER` in this terminal first. Dropping the table also removes user documents added through `replace`.

```bash
python 89_rag.py cleanup --yes
```

- To restart **document search**, check the two objects below. The basic exercise already drops `M89_ACL` on successful completion. Remove it here if you recreated the list.

```sql
DROP TABLE IF EXISTS M89_ACL;
DROP TABLE IF EXISTS M89_DOCS;
```

- Use the following statement only to clear previous **SDK binding** results and start again.

```sql
DROP TABLE IF EXISTS M89_SDK;
```

Wait until you finish graph SQL and the Python recursion example before [dropping the graph tables](#clean-up). After all checks, use `machadmin -s` only on a dedicated server that you started yourself.

## Graph Search Troubleshooting {#graph-search-troubleshooting}

| Symptom | What to check |
|---|---|
| WITH RECURSIVE itself is rejected | Whether the server is a DBMS 9.0 that supports WITH RECURSIVE, the host and port you actually connected to, and whether it is the Standard edition |
| [ERR-02392](/dbms-v2/reference/error-codes/#recursive-input) | Check the tables read by the anchor and recursive term, including references through CTEs, views and subqueries. Find asset keys in TRANSACTION first, then join TAG readings or LOG alarms after traversal. |
| A cycle never terminates | Whether depth or path is part of the whole output tuple under UNION, and whether UNION ALL has depth and visit conditions |
| The same node appears several times | Whether this is a parallel edge, a different path, or the intended result of UNION ALL |
| String paths are truncated, or type errors appear | CAST and length in the anchor and recursive term, and the LONG type for integer IDs |
| An error appears even though the anchor is empty | Static validation is not skipped. Check the recursive term's columns, references, and types |
| More result rows than Top-K | Distinguish HIT from PATH, STEP, and EDGE_SOURCE. Do not count source-evidence rows as documents |
| Old or unpublished sources are returned | DOCUMENT.state and current_version, CHUNK.document_version, and kb_id in every evidence JOIN |
| Running EXPLAIN as prepared fails | Run the plan with a plain cursor. Keep it separate from the prepared business SELECT |
| FULL alone cannot prove index use | Read the plain EXPLAIN tree and KEY RANGE together with FULL's execution statistics |
| The SQL succeeded but there is no evidence for an answer | Graph and search scores do not guarantee a correct business answer. Check the sources and your abstention policy |

### Examples That Are Meant to Fail {#examples-that-are-meant-to-fail}

The two queries below are **meant to be rejected**, so run them apart from the normal exercises. The first has a mismatched column count; the second fails because recursive UNION does not support deduplicating TEXT.

Run these queries one at a time. If your tool stops on errors, submit the next query separately. The second may report `ERR-02010` with a diagnostic about an unsupported recursive CTE form. After the error, confirm `SELECT 1 AS N` returns 1 on the same connection before continuing.

```sql
-- Both statements should fail. Run them separately from the successful examples.
WITH RECURSIVE R(N) AS (SELECT 1 UNION ALL SELECT N,2 FROM R) SELECT * FROM R;
WITH RECURSIVE R(T) AS (SELECT CAST('seed' AS TEXT) UNION SELECT T FROM R) SELECT T FROM R;
```

### Clean up {#clean-up}

Run the following **after confirming that the `M89_G_` objects are the ones you created in this section**. Dropping a table also removes that table's indexes.

If setup stopped midway, run only statements for successfully created tables. This list excludes `M89_DOCS`, `M89_RAG`, and the `GRRAG_` data for Ollama.

```sql
-- Confirm you created these objects in the graph exercise before running cleanup.
DROP TABLE M89_G_EVIDENCE;
DROP TABLE M89_G_EDGE;
DROP TABLE M89_G_NODE;
DROP TABLE M89_G_CHUNK;
DROP TABLE M89_G_DOCUMENT;
```

Shut down only the practice server you started. Leave any previously running production server in service.
