---
type: dbms
title: Fixed-dimensional vectors with VECTOR
weight: 95
toc: true
description: Specify the dimension and embedding space. Handle zero vectors, NULLs, and short inputs, and check distance sort order.
aliases:
  - /dbms/reference/sql/types/vector/
  - /dbms-9.0/reference/sql/types/vector/
---

{{< dbms_since "v9.0.0" >}}

`VECTOR(n)` stores numeric vectors of equal length in a Standard Edition TRANSACTION table. The dimension `n` ranges from 1 to 65,536. Each element is a finite FLOAT32 value.

Create embeddings for search with the same model and preprocessing. If the number of elements varies by row, as with multichannel measurements, or if you need to preserve NULL elements, use a [numeric ARRAY](/dbms/sql/types/array/).

## Declaration and insertion {#declaration-and-insertion}

```sql
CREATE TRANSACTION TABLE VECTOR_DOCS (
 ID LONG PRIMARY KEY,
 EMBEDDING VECTOR(3) PROPERTY(EMBEDDING_SPACE='documents-v1')
);
INSERT INTO VECTOR_DOCS VALUES(1,TO_VECTOR('[1,0,0]',3));
SELECT VECTOR_TO_JSON(EMBEDDING) FROM VECTOR_DOCS WHERE ID=1;
```

The three elements are 1, 0, and 0. `TO_VECTOR` converts existing numbers to a vector. Your application computes embeddings from the source text.

`EMBEDDING_SPACE` names the embedding space shared by documents and queries. When calling [VECTOR_SEARCH](/dbms/sql/syntax/search-syntax/) on this column, specify `SPACE 'documents-v1'`. Even if dimensions match, keep vectors from different models, versions, preprocessing steps, or normalization schemes separate. The space name alone cannot verify which model produced a vector.

## Value conversion and distance functions {#value-conversion-and-distance-functions}


| Expression | Result and rules |
|---|---|
| `TO_VECTOR(value,n)` | Numeric JSON VARCHAR/TEXT/CLOB or a FLOAT ARRAY → VECTOR(n) |
| `VECTOR_DIM(v)` | The dimension, as an INTEGER |
| `VECTOR_NORM(v)` | L2 norm DOUBLE |
| `VECTOR_NORMALIZE(v)` | A unit vector of the same dimension. A zero vector is an error |
| `VECTOR_DISTANCE(a,b,'COSINE')` | 1−cosine similarity. A zero vector is rejected |
| `VECTOR_DISTANCE(a,b,'L2')` | Unsquared Euclidean distance |
| `VECTOR_DISTANCE(a,b,'INNER_PRODUCT')` | The negated inner product |
| `VECTOR_TO_JSON(v)` | Numeric JSON, as TEXT |
| `CAST(v AS FLOAT[n])` / `DOUBLE[n]` | A SQL ARRAY of the same dimension. The ARRAY declaration bound is n≤65536 |

A smaller distance indicates a closer match. Pass the third argument to the distance function as a string, such as `'L2'`. Use `METRIC L2` for the search function option. The two vectors must have the same number of dimensions. `TO_VECTOR` does not normalize automatically.

```sql
SELECT VECTOR_TO_JSON(TO_VECTOR('[1,null]',4)) AS padded;
SELECT VECTOR_DISTANCE(TO_VECTOR('[3,0]',2),
                       TO_VECTOR('[0,4]',2), 'L2') AS d;
```

The first result is `[1,0,0,0]`. The second is 5, the straight-line distance between the two points.

| Input | Behavior |
|---|---|
| A numeric JSON array contains `null` | Converts that element to 0. Check the input conventions for each SDK. |
| Supply a short vector through JSON or insert one into a fixed-dimension column | Pads the end with zeros |
| All elements are 0 | A zero vector is a stored value. It cannot be used for cosine distance or normalization. |
| The vector column is SQL NULL | The row has no vector. This differs from a zero vector. |
| Too many dimensions, NaN, Infinity, or invalid numeric JSON | Input error |

## Convert to an array of the same length {#convert-to-an-array-of-the-same-length}

In 9.0, you can convert even a `VECTOR(4096)` to a `DOUBLE[4096]` or `FLOAT[4096]` array of the same length. Check just the number of elements without printing the entire vector.

```sql
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS DOUBLE[4096])) AS n;
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS FLOAT[4096])) AS n;
```

Both results are 4096. Only three numbers were supplied, and vector creation filled the remaining positions with zeros. If the entire column is SQL NULL, each function follows its own NULL propagation rules. An invalid type raises an error.

[Search exercises and index selection](/dbms/ai-search/search-indexes/)

## JSON output for large vectors {#json-output-for-large-vectors}

`VECTOR_TO_JSON` reserves an output buffer sized to the input dimension. It returns the whole
value as TEXT even for a large vector whose JSON representation exceeds 32 KiB. The output length
varies with the dimension and the numeric representation, so do not receive it into a small
fixed-length string in your application.

The element-count limit of a SQL ARRAY and the dimension limit of a VECTOR are separate. Read
large vectors through the native VECTOR API or `VECTOR_TO_JSON`. When a CLI screen or an
application abbreviates the output, check the length of the server's return value separately from
the client's display and buffer limits.
