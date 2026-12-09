---
type: docs
title: '11.2 Search Methods and Index Selection'
weight: 20
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/search-indexes/
---

{{< dbms_since "v8.9.0" >}}

After the first search exercise, choose a search method and an index. Semantic search finds
nearby vectors, BM25 computes keyword relevance, and Hybrid search combines the two results.

The `[ ]` below marks optional items; do not type them into the actual SQL.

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
| TABLE, VECTOR, TEXT | Table and column identifiers. A value bind `?` cannot replace a table name |
| QUERY_VECTOR | A VECTOR expression, a JSON conversion expression, or a native bind whose target type is known |
| QUERY_TEXT | A plain string expression or a bind |
| TOP_K | Required integer, 1 to 1000. Can be bound as a value |
| MODE | AUTO by default; EXACT works without a vector index. In Hybrid it applies to the vector branch |
| METRIC | COSINE by default. Write the search option as an identifier, as in `METRIC COSINE` |
| SPACE | Required as the same string literal when the column declares EMBEDDING_SPACE. Omit it for columns without one |
| FILTER | Applied before Top-K candidates are selected. Plain SQL predicates and correlated EXISTS are allowed |
| RESULT_PREFIX | `__SEARCH_` by default. Change it when a returned name collides with a source column. Result names are normalized to upper case |
| VECTOR_WEIGHT | 0 to 1 in Hybrid, 0.5 by default. 0 activates text only, 1 activates the vector only |
| VECTOR_CANDIDATES and TEXT_CANDIDATES | Candidate ceiling per Hybrid branch. From TOP_K to 10000, max(100,10×TOP_K) by default |

The calling rules are as follows.

- Call a search function as a relation in the FROM clause. A scalar call such as
  `SELECT VECTOR_SEARCH(...)` is not supported syntax.
- Repeating an option or passing an unknown name is an error.
- To use the text branch, a prepared BM25 index must exist.
- With a weight of 0 you can omit QUERY_VECTOR, and with 1 you can omit QUERY_TEXT. Even when
  omitted, static checks such as the column and SPACE are still performed.

Returned rows carry the source columns plus `__SEARCH_TEXT_SCORE` and
`__SEARCH_VECTOR_DISTANCE`, and Hybrid adds `__SEARCH_SCORE`. In Hybrid, a row that arrived from
only one branch may have a NULL score for the other branch.

A search function does not guarantee an order, so specify the final display order with ORDER BY.

Hybrid does not simply add the distance and the BM25 score. It combines the rank of each branch
with the following formula.

```text
score = w/(60 + vector_rank) + (1-w)/(60 + text_rank)
```

`w` is VECTOR_WEIGHT, and a branch with no row contributes 0. A larger score ranks higher.

The candidate count per branch and the final TOP_K are separate. For example, you can gather 100
per branch, combine them, and return only the final 5.

### VECTOR Values and Distance

| Expression | Result and rules |
|---|---|
| `TO_VECTOR(value,n)` | Numeric JSON VARCHAR/TEXT/CLOB or a FLOAT ARRAY → VECTOR(n) |
| `VECTOR_DIM(v)` | Dimension as INTEGER |
| `VECTOR_NORM(v)` | L2 norm as DOUBLE |
| `VECTOR_NORMALIZE(v)` | Unit vector of the same dimension. A zero vector is an error |
| `VECTOR_DISTANCE(a,b,'COSINE')` | 1−cosine similarity. Rejects zero vectors |
| `VECTOR_DISTANCE(a,b,'L2')` | Euclidean distance, not squared |
| `VECTOR_DISTANCE(a,b,'INNER_PRODUCT')` | Negated inner product |
| `VECTOR_TO_JSON(v)` | Numeric JSON as TEXT |
| `CAST(v AS FLOAT[n])` / `DOUBLE[n]` | SQL ARRAY of the same dimension. The ARRAY declaration bound is n≤65536 |

In all three distance functions **a smaller value ranks higher**. Write the third argument as a
string, as in `'L2'`.

The input handling rules are as follows.

- Both inputs must have the same dimension. NaN and Infinity, non-numeric JSON, and
  out-of-range values are rejected.
- JSON or fixed VECTOR column input shorter than the declared dimension is zero-padded at the
  end. Exceeding the dimension is an error.
- A NULL element inside JSON is corrected to 0. A column value that is entirely SQL NULL and a
  zero vector remain distinct values.
- How element NULLs are handled differs by SDK.

`TO_VECTOR` does not normalize automatically. Applying the same model, the same revision, and
the same preprocessing and normalization policy to documents and questions is the application's
responsibility.

SPACE is the mechanism that names that contract. It does not run the model or verify that a
vector really came from it. Even at the same dimension, mixing vectors from different models in
one column breaks semantic search.

VECTOR(4096) can be stored but cannot be cast to SQL `DOUBLE[4096]`. An ARRAY declaration bound
of 65,536 does not make the cast possible, so read large vectors from a native SDK result or as
the TEXT of `VECTOR_TO_JSON(V)`.

When the input is entirely SQL NULL, each function propagates NULL as its contract specifies.
That does not mean a type-mismatched input is accepted.

## Permissions and Business Filters

Where you place a predicate changes the result.

- `FILTER(TENANT=1)` filters **before Top-K is selected**, so Top-K is taken within tenant 1.
- A `WHERE R.TENANT=1` outside the search reduces **the Top-K already selected**, so the result
  set and the row count can differ.

Business permissions must not be applied afterwards, so the application has to put them inside
the search function.

In the ACL example in 11.1, `D` is the alias of the searched rows and `R` is the alias of the
returned relation. Inside `FILTER` there is no returned relation yet, so use `D`.

Obtain the user and tenant values from the business permissions of an authenticated session and
bind them. Do not build an API that trusts a tenant number received from the screen.

If you already have a Python prepared cursor, you can bind the document permission along with
it as follows. First prepare `M89_ACL(USER_ID INTEGER,DOC_ID INTEGER)` and its permission rows.

```python
query = """SELECT R.ID,R.BODY FROM VECTOR_SEARCH(TABLE M89_DOCS AS D,VECTOR D.V,
 QUERY_VECTOR TO_VECTOR(?,3),SPACE 'm89-numeric-v1',MODE EXACT,
 FILTER(D.TENANT=? AND EXISTS(SELECT 1 FROM M89_ACL A
 WHERE A.USER_ID=? AND A.DOC_ID=D.DOC_ID)),TOP_K ?) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID"""
cur.execute(query, ['[1,0,0]', 1, 7, 3])
print(cur.fetchall())
```

For simple predicates such as tenant or a range, adding a B-tree index helps the leading-filter
optimization.

Predicates that use OR, function expressions, or correlated EXISTS are all supported in SQL.
They may, however, be evaluated as a general FILTER instead of taking the simple B-tree leading
path.

When one document has several ACL rows, a JOIN duplicates the source chunk that many times.
EXISTS is the better fit in that case.

Only three search functions are public: TEXT_SEARCH, VECTOR_SEARCH, and HYBRID_SEARCH.

You cannot call the internal candidate executor as a SQL function named `SEARCH_CANDIDATES`, and
`CANDIDATES(SELECT...)`, GRAPH_TRAVERSE, `MODE ANN`, and VECTOR_TO_STR are not supported syntax
either.

## Syntax Reference

- [VECTOR type](/dbms/reference/sql/types/vector/)
- [Search syntax and functions](/dbms/reference/sql/syntax/search-syntax/)
