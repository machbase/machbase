---
type: docs
title: '11.10 Troubleshooting and Exercise Cleanup'
weight: 100
toc: true
aliases:
  - /dbms-9.0/ai-search-graphrag/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

When an exercise does not behave as expected, find the symptom in the table below. Run the
cleanup commands at the end only against objects you created in that exercise.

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
| Rows come back but none answer the question | Top-K does not guarantee an answerable result. Check the evidence and your abstention policy |
| Vector is not a constructor, or the enum is missing | Check the actual path to the latest SDK and the local package |
| The client cannot receive a VECTOR converted to a numeric ARRAY | Check the target ARRAY's declared bound and the connection's ARRAY extension negotiation |
| Model loading takes a long time for every question | This is how a new CLI process behaves. A service reuses one model instance |
| Table or PK conflicts on a rerun | Check the state left by the previous exercise. Clean up only the M89_ objects you created, by name |

### Two Ways to Measure Search Quality

**ANN Recall@K** shows how well the index reproduces Exact results. Compare Exact Top-K with the
AUTO result under the **same model, query vector, filter, and snapshot**.

If E is the ID set from Exact and A is the set from AUTO, Recall is `|A∩E|/|E|`. Treat an empty E
as N/A. Measure latency from execute until every row has been fetched, under the same conditions.

**Document relevance quality** is measured separately. Even at 100% Recall@K, wrong embeddings,
chunking, or ground-truth definitions will fail to answer a business question.

- Fix the expected evidence and source for each question **before** running the search.
- Check Hit@K, missing evidence, and questions that have no correct answer.
- Choose settings with development questions, and confirm them with a separate evaluation set.
- If you added ground-truth evidence after seeing the results, do not report that score as a
  held-out evaluation.

### Cleanup

Delete only the objects from the examples you ran. Clean up the M89_RAG table created by the
Python load with the following CLI.

```bash
python 89_rag.py cleanup --yes
```

Save the following SQL to a file and run it to remove the SQL and SDK exercise objects.

```sql
DROP TABLE IF EXISTS M89_ACL;
DROP TABLE IF EXISTS M89_DOCS;
DROP TABLE IF EXISTS M89_SDK;
```

Stop only the dedicated server you started for the exercise, with `machadmin -s`.

## Graph Search Troubleshooting

| Symptom | What to check |
|---|---|
| WITH RECURSIVE itself is rejected | Whether the server is a DBMS 9.0 that supports WITH RECURSIVE, the host and port you actually connected to, and whether it is the Standard edition |
| [ERR-02392](../../reference/error-codes/#recursive-input) | Check the tables read by the anchor and recursive term, including references through CTEs, views and subqueries. Find asset keys in TRANSACTION first, then join TAG readings or LOG alarms after traversal. |
| A cycle never terminates | Whether depth or path is part of the whole output tuple under UNION, and whether UNION ALL has depth and visit conditions |
| The same node appears several times | Whether this is a parallel edge, a different path, or the intended result of UNION ALL |
| String paths are truncated, or type errors appear | CAST and length in the anchor and recursive term, and the LONG type for integer IDs |
| An error appears even though the anchor is empty | Static validation is not skipped. Check the recursive term's columns, references, and types |
| More result rows than Top-K | Distinguish HIT from PATH, STEP, and EDGE_SOURCE. Do not count source-evidence rows as documents |
| Old or unpublished sources are returned | DOCUMENT.state and current_version, CHUNK.document_version, and kb_id in every evidence JOIN |
| Running EXPLAIN as prepared fails | Run the plan with a plain cursor. Keep it separate from the prepared business SELECT |
| FULL alone cannot prove index use | Read the plain EXPLAIN tree and KEY RANGE together with FULL's execution statistics |
| The SQL succeeded but there is no evidence for an answer | Graph and search scores do not guarantee a correct business answer. Check the sources and your abstention policy |

### Examples That Are Meant to Fail

The two queries below are **meant to be rejected**, so run them apart from the normal exercises.
The first has a mismatched column count; the second fails because recursive UNION does not
support deduplicating TEXT.

After the error, running `SELECT 1 AS N` on the same connection shows that the connection can be
reused as it is.

```sql
-- Both statements are meant to be rejected. Run them apart from the working examples.
WITH RECURSIVE R(N) AS (SELECT 1 UNION ALL SELECT N,2 FROM R) SELECT * FROM R;
WITH RECURSIVE R(T) AS (SELECT CAST('seed' AS TEXT) UNION SELECT T FROM R) SELECT T FROM R;
```

### Exercise Cleanup

Run the following **after confirming that the `M89_G_` objects are the ones you created in this
section**. Dropping a table also removes that table's indexes.

Check the names so that you do not also delete M89_DOCS or the `GRRAG_` data from other
exercises.

```sql
-- Run this after confirming you created these objects in the graph exercise.
DROP TABLE M89_G_EVIDENCE;
DROP TABLE M89_G_EDGE;
DROP TABLE M89_G_NODE;
DROP TABLE M89_G_CHUNK;
DROP TABLE M89_G_DOCUMENT;
```

Shut down only the exercise server you started yourself. Do not stop a business server that was
already running with an exercise cleanup command.
