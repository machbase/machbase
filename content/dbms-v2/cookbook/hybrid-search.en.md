---
type: dbms-v2
toc: true
title: Search for “pump” and related symptoms together
weight: 220
description: A passage about pump inspection can still qualify by keyword while its embedding is pending.
nextstep: cookbook/graph
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [search setup script](/assets/dbms-v2/en/9.0/89_quickstart.sql) once to create `M89_DOCS` and its indexes. The `SPACE` name and numerical vectors are illustrative. They were not generated from the text or the question.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/en/cookbook/hybrid-search.sql)

```sql
SELECT R.ID, R.BODY
FROM HYBRID_SEARCH(
    TABLE M89_DOCS, VECTOR V, TEXT BODY,
    QUERY_VECTOR TO_VECTOR('[1,0,0]',3), QUERY_TEXT 'pump',
    SPACE 'm89-numeric-v1', MODE AUTO, VECTOR_WEIGHT 0.5,
    VECTOR_CANDIDATES 10, TEXT_CANDIDATES 10,
    FILTER(TENANT=1), TOP_K 3
) R ORDER BY R.__SEARCH_SCORE DESC, R.ID;
```

## Reading the result {#reading-the-result}

| Candidate ID | Content | What to check |
|---:|---|---|
| 1 | Pump valve and leak inspection | The combined ranking reflects both searches |
| 2 | Pump vibration and noise check | Matches both the keyword and the vector |
| 6 | Pump inspection awaiting embedding | Found by text even with a NULL vector |

The table shows one run with the English sample. Search mode, index statistics, and ties can change the order. Notice why ID 6, missing from [vector search alone](/dbms-v2/cookbook/manual-search/), now appears.

{{< v2-lab "retrieval" "Choose a search method for the question" "" >}}

## Apply this to your data {#apply-this-to-your-data}

Text scores and vector distances have different scales and directions. Evaluate the combined ranking against the actual passages instead of adding raw scores.

[Search methods and indexes](/dbms-v2/ai-search/search-indexes/)

Once you finish the vector and hybrid examples, [review the cleanup instructions](/dbms-v2/ai-search/troubleshooting/#cleanup-ref) and drop only the `M89_DOCS` table you created.
