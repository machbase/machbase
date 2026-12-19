---
type: dbms
title: TEXT_SEARCH, VECTOR_SEARCH, and HYBRID_SEARCH
weight: 95
toc: true
description: Find documents by keyword and vector proximity. Distinguish filtering candidates from ordering the final results.
aliases:
  - /dbms/reference/sql/syntax/search-syntax/
  - /dbms-9.0/reference/sql/syntax/search-syntax/
---

{{< dbms_since "v9.0.0" >}}

On TRANSACTION tables in Standard Edition, put search functions in `FROM`. Choose keyword search, distance from a query vector, or a combination of the two rankings.

| Function | Prerequisites | Results to show first |
|---|---|---|
| `TEXT_SEARCH` | The BM25 index on the text column is `READY` | Rows with higher `__SEARCH_TEXT_SCORE` |
| `VECTOR_SEARCH` | Query vector in the same space with matching dimensions. `EXACT` needs no search index. | Rows with smaller `__SEARCH_VECTOR_DISTANCE` |
| `HYBRID_SEARCH` | Inputs and indexes for each enabled branch | Rows with higher `__SEARCH_SCORE` |

For a word match without a score in a LOG table, use [SEARCH and ESEARCH](/dbms/sql/syntax/search-esearch-regexp-syntax/).

## Call syntax {#call-syntax}

{{< sql_syntax name="search" >}}

The `[ ]` below marks optional items. Do not type them in the actual SQL.

```text
TEXT_SEARCH(TABLE table [AS alias],TEXT column,QUERY_TEXT expression,TOP_K integer
 [,FILTER(predicate)] [,RESULT_PREFIX 'prefix'])

VECTOR_SEARCH(TABLE table [AS alias],VECTOR column,QUERY_VECTOR expression,TOP_K integer
 [,SPACE 'space'] [,METRIC COSINE|L2|INNER_PRODUCT] [,MODE AUTO|EXACT]
 [,FILTER(predicate)] [,RESULT_PREFIX 'prefix'])

HYBRID_SEARCH(TABLE table [AS alias],VECTOR column,TEXT column,TOP_K integer
 [,QUERY_VECTOR expression] [,QUERY_TEXT expression] [,SPACE 'space']
 [,METRIC COSINE|L2|INNER_PRODUCT] [,MODE AUTO|EXACT] [,VECTOR_WEIGHT number]
 [,VECTOR_CANDIDATES integer] [,TEXT_CANDIDATES integer]
 [,FILTER(predicate)] [,RESULT_PREFIX 'prefix'])
```

| Item | Usage rule |
|---|---|
| TABLE, VECTOR, TEXT | Table and column identifiers. A value bind `?` does not substitute a table name |
| QUERY_VECTOR | A VECTOR expression, a JSON conversion expression, or a native bind whose target type is known |
| QUERY_TEXT | An ordinary string expression or a bind |
| TOP_K | A required integer, 1 to 1000. A value bind is allowed |
| MODE | The default is AUTO. EXACT works without a vector index. For hybrid search, MODE applies to the vector branch. |
| METRIC | COSINE by default. The search option is written as an identifier, as in `METRIC COSINE` |
| SPACE | Required as the same string literal when the column declares EMBEDDING_SPACE. Omitted for a column that does not declare one |
| FILTER | Applied before the Top-K candidates are chosen. Ordinary SQL predicates and a correlated EXISTS can be used |
| RESULT_PREFIX | `__SEARCH_` by default. Change it when a returned name collides with a source column. Result names are normalized to upper case |
| VECTOR_WEIGHT | 0 to 1 in Hybrid, 0.5 by default. 0 activates text only, 1 activates vector only |
| VECTOR_CANDIDATES and TEXT_CANDIDATES | The candidate cap per Hybrid branch. From TOP_K up to 10000, max(100,10×TOP_K) by default |

## Filters and result columns {#filters-and-result-columns}

Alias the search function to read source and search result columns together. Scalar calls such as `SELECT VECTOR_SEARCH(...)` are unsupported. Repeated or unknown options cause an error. An active text branch requires a ready BM25 index. A weight of 0 lets you omit QUERY_VECTOR and a weight of 1 lets you omit QUERY_TEXT. Static checks on columns and SPACE still apply.

Search results add `__SEARCH_TEXT_SCORE` and `__SEARCH_VECTOR_DISTANCE` to the source rows. Hybrid search also adds `__SEARCH_SCORE`. A row that is missing from one hybrid branch can have a NULL distance or text score for that branch. Specify the final display order with ORDER BY.

## Vector search example {#vector-search-example}

Use `M89_DOCS` from the [first search exercise](/dbms/ai-search/getting-started/). To restrict the search to one site, put `FILTER` inside the function. Filtering out other sites in an outer `WHERE` can discard candidates after selection and leave fewer than three rows.

```sql
SELECT R.ID, R.BODY, R.__SEARCH_VECTOR_DISTANCE
  FROM VECTOR_SEARCH(
    TABLE M89_DOCS, VECTOR V, QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
    SPACE 'm89-numeric-v1', METRIC COSINE, MODE EXACT,
    FILTER(TENANT=1), TOP_K 3
  ) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE, R.ID;
```

ID 1 has distance 0, ID 2 about 0.02986. IDs 3 and 5 both have distance 1. The site filter excludes ID 4, and ID 6 has a NULL vector. `ORDER BY` determines how the selected rows are displayed.

## Combine two search rankings {#combine-two-search-rankings}

`HYBRID_SEARCH` calculates the final score from each branch's rank. Here `w` is `VECTOR_WEIGHT`.

```text
score = w/(60 + vector_rank) + (1-w)/(60 + text_rank)
```

A missing branch contributes 0, and a larger score ranks first. The candidate counts and the
final TOP_K are separate. For example, you can combine 100 candidates from each branch and return
5 in the end.



## Related documents {#related-documents}

- [VECTOR values and distance functions](/dbms/sql/types/vector/)
- [Search exercises and index selection](/dbms/ai-search/search-indexes/)
