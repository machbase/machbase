---
type: docs
title: 'VECTOR'
weight: 95
toc: true
aliases:
  - /dbms-8.9/reference/sql/types/vector/
---

{{< dbms_since "v8.9.0" >}}

`VECTOR(n)` stores 1 to 65,536 finite FLOAT32 elements.
It is used in TRANSACTION tables of the Standard Edition.

## Declaration and Insertion

```sql
CREATE TRANSACTION TABLE VECTOR_DOCS (
 ID LONG PRIMARY KEY,
 EMBEDDING VECTOR(3) PROPERTY(EMBEDDING_SPACE='documents-v1')
);
INSERT INTO VECTOR_DOCS VALUES(1,TO_VECTOR('[1,0,0]',3));
SELECT VECTOR_TO_JSON(EMBEDDING) FROM VECTOR_DOCS WHERE ID=1;
```

`EMBEDDING_SPACE` identifies the embedding contract used for documents and questions.

## Value Conversion and Distance Functions


| Expression | Result and rules |
|---|---|
| `TO_VECTOR(value,n)` | Numeric JSON VARCHAR/TEXT/CLOB or a FLOAT ARRAY → VECTOR(n) |
| `VECTOR_DIM(v)` | The dimension, as an INTEGER |
| `VECTOR_NORM(v)` | The L2 norm, as a DOUBLE |
| `VECTOR_NORMALIZE(v)` | A unit vector of the same dimension. A zero vector is an error |
| `VECTOR_DISTANCE(a,b,'COSINE')` | 1−cosine similarity. A zero vector is rejected |
| `VECTOR_DISTANCE(a,b,'L2')` | The Euclidean distance, not squared |
| `VECTOR_DISTANCE(a,b,'INNER_PRODUCT')` | The negated inner product |
| `VECTOR_TO_JSON(v)` | Numeric JSON, as TEXT |
| `CAST(v AS FLOAT[n])` / `DOUBLE[n]` | A SQL ARRAY of the same dimension. The ARRAY declaration bound is n≤65536 |

For every distance, a smaller value ranks first. The third argument of a distance function is a
string, such as `'L2'`. The input dimensions must match, and NaN, Infinity, malformed numeric
JSON, and out-of-range values are rejected. A short input to JSON or to a fixed VECTOR column is
padded with trailing zeros, but exceeding the dimension is an error. A NULL element in JSON is
corrected to 0, and a whole-column SQL NULL is distinguished from a zero vector. Each SDK's
policy for element NULLs differs by language.

`TO_VECTOR` does not normalize automatically. Apply the same model, revision, preprocessing, and
normalization policy to documents and questions alike. A SPACE is a name attached to that
contract, not a feature that runs or validates a model. Even at the same 1024 dimensions, mixing
vectors from different models breaks semantic search.

A VECTOR(4096) can be stored but cannot be CAST to SQL DOUBLE[4096]. Read large vectors through
a native SDK result or as TEXT from `VECTOR_TO_JSON(V)`. A whole-value SQL NULL input to a
function propagates NULL per that function's contract, which does not mean an invalid type is
accepted.


[Search exercises and index selection](/dbms/ai-search-graphrag/search-indexes/)

## JSON Output for Large Vectors

`VECTOR_TO_JSON` reserves an output buffer sized to the input dimension. It returns the whole
value as TEXT even for a large vector whose JSON representation exceeds 32 KiB. The output length
varies with the dimension and the numeric representation, so do not receive it into a small
fixed-length string in your application.

The element-count limit of a SQL ARRAY and the dimension limit of a VECTOR are separate. Read
large vectors through the native VECTOR API or `VECTOR_TO_JSON`. When a CLI screen or an
application abbreviates the output, check the length of the server's return value separately from
the client's display and buffer limits.
