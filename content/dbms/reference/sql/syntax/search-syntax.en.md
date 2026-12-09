---
type: docs
title: 'Vector, Text, and Hybrid Search'
weight: 95
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/search-syntax/
---

{{< dbms_since "v8.9.0" >}}

The `[ ]` below marks optional items; do not type them in the actual SQL.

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
| MODE | AUTO by default; EXACT works without a vector index. In Hybrid it applies to the vector branch |
| METRIC | COSINE by default. The search option is written as an identifier, as in `METRIC COSINE` |
| SPACE | Required as the same string literal when the column declares EMBEDDING_SPACE. Omitted for a column that does not declare one |
| FILTER | Applied before the Top-K candidates are chosen. Ordinary SQL predicates and a correlated EXISTS can be used |
| RESULT_PREFIX | `__SEARCH_` by default. Change it when a returned name collides with a source column. Result names are normalized to upper case |
| VECTOR_WEIGHT | 0 to 1 in Hybrid, 0.5 by default. 0 activates text only, 1 activates vector only |
| VECTOR_CANDIDATES and TEXT_CANDIDATES | The candidate cap per Hybrid branch. From TOP_K up to 10000, max(100,10×TOP_K) by default |

A search function is called as a relation in the FROM clause. A scalar call such as
`SELECT VECTOR_SEARCH(...)` is not supported syntax. Duplicating an option or giving an unknown
option name is an error. An active text branch requires a prepared BM25 index. With a weight of 0
you may omit QUERY_VECTOR, and with a weight of 1 you may omit QUERY_TEXT, but the static checks
on the column, the SPACE, and so on still apply.

`__SEARCH_TEXT_SCORE`, `__SEARCH_VECTOR_DISTANCE`, and, for Hybrid, `__SEARCH_SCORE` are added to
the returned source rows. A row absent from one Hybrid branch may have NULL for that branch's
distance or text score. Specify the final display order with ORDER BY.

Hybrid does not simply add the distance and the BM25 score. It combines each branch's rank with
the following formula.

```text
score = w/(60 + vector_rank) + (1-w)/(60 + text_rank)
```

A missing branch contributes 0, and a larger score ranks first. The candidate counts and the
final TOP_K are separate. For example, you can combine 100 candidates from each branch and return
5 in the end.



## Related Documents

- [VECTOR values and distance functions](../../types/vector/)
- [Search exercises and index selection](/dbms/ai-search-graphrag/search-indexes/)
