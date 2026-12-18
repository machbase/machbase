---
type: dbms-v2
toc: true
title: Find passages related to a maintenance question
weight: 210
description: Compare passages from the same site with a sample vector for pump inspection. You can check distances without an embedding model.
nextstep: cookbook/hybrid-search
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [search setup script](/assets/dbms-v2/en/9.0/89_quickstart.sql) once to create `M89_DOCS` and its indexes. The `SPACE` name and numerical vectors are illustrative. They were not generated from the text or the question.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/manual-search.sql)

```sql
SELECT R.ID, R.BODY, R.__SEARCH_VECTOR_DISTANCE AS distance
FROM VECTOR_SEARCH(
    TABLE M89_DOCS, VECTOR V, QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
    SPACE 'm89-numeric-v1', METRIC COSINE, MODE EXACT,
    FILTER(TENANT=1), TOP_K 3
) R ORDER BY R.__SEARCH_VECTOR_DISTANCE, R.ID;
```

## Reading the result {#reading-the-result}

| Passage ID | Passage | Cosine distance |
|---:|---|---:|
| 1 | Pump valve and leak inspection | 0 |
| 2 | Pump vibration and noise check | About 0.02986 |
| 3 | Motor bearing replacement | 1 |

Order by increasing distance. ID 4 has the same vector as the question but belongs to another site. ID 6 has a NULL vector.

## Apply this to your data {#apply-this-to-your-data}

For your documents, use the same embedding model and dimensions for the query and passages. Apply access restrictions before selecting candidates, then verify the source and revision.

[Split documents and connect an embedding model](/dbms-v2/ai-search/document-rag/)

Once you finish the vector and hybrid examples, [review the cleanup instructions](/dbms-v2/ai-search/troubleshooting/#cleanup-ref) and drop only the `M89_DOCS` table you created.
