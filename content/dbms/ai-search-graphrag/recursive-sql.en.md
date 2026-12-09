---
type: docs
title: '11.4 Traversing Relationships with Recursive SQL'
weight: 40
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/recursive-sql/
---

{{< dbms_since "v8.9.0" >}}

A recursive CTE uses the result of the previous iteration as the input to the next one.

The first numeric example runs without any table. Run the relationship-traversal examples after
preparing the [graph exercise data](../knowledge-model/).

```sql
WITH RECURSIVE cte_name(col1, col2) AS (
    -- First working set: the anchor
    SELECT ...
    UNION ALL
    -- Recursive term that reads the previous working set
    SELECT ... FROM cte_name ... WHERE ...
)
SELECT ... FROM cte_name;
```

The `...` in the block above is for explaining the syntax; do not run it as it is. The SQL from
the numeric example onward is runnable.

1. The anchor runs and produces the first working set.
2. The recursive term reads the previous working set and produces the next one.
3. Iteration stops when the next working set is empty.
4. The final SELECT reads the accumulated result. Specify a final `ORDER BY` when you need a
   display order.

| Set operator | Behavior | What to watch for in cycles |
|---|---|---|
| `UNION` | Does not add a row equal to an **entire output tuple** already accumulated | Emitting only node_id removes revisits of the same node |
| `UNION ALL` | Adds duplicates as they are | You must write termination using depth, visited path, or a business predicate |

Deduplication works on the **entire output tuple**. So when `UNION` emits `(node_id,depth)`,
`(2,0)` and `(2,2)` remain distinct tuples. A cycle whose depth keeps growing does not end on
its own just because you used `UNION`.

NULL is subject to deduplication as well. Declaring the type, as in `CAST(NULL AS LONG)`, is
safer than an untyped NULL.

Write the anchor and the recursive term with the same column count and order, and with
compatible types. For string paths and DECIMAL, state the width and precision on both sides, as
in the examples below.

Reading the same recursive CTE several times in one statement shares that producer's result.
That does not mean a plain non-recursive CTE is always materialized exactly once.

## Relationship Traversal Exercise

[Download the relationship traversal SQL](/assets/dbms-8.9/89_recursive_queries.sql)

Run the block below with `89_recursive_queries.sql` after running the setup file. Only the first
numeric iteration can run without the tables.

The traversal examples in this section exist to explain the recursive syntax. The SQL that also
carries the document permissions and version filters a service needs is in 11.6.

[Download the full code: example-4-1.sql](/assets/dbms-8.9/example-4-1.sql)

<details>
<summary>Show the full code</summary>

```sql
-- 1. Numeric iteration without a model or table
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG)
 UNION ALL SELECT N+1 FROM R WHERE N<5
) SELECT N FROM R ORDER BY N;

-- 2. Forward from bearing 2: 1,2,3. UNION removes the duplicate edge and the 2↔3 cycle.
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION
 SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;

-- 3. Depth limit with UNION ALL: 1/3/1 rows at depth 0/1/2
WITH RECURSIVE R(NODE_ID,DEPTH) AS (
 SELECT node_id,CAST(0 AS LONG) FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION ALL
 SELECT E.target_id,R.depth+1 FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id AND R.depth<2
) SELECT DEPTH,COUNT(*) AS ROWS_AT_DEPTH FROM R GROUP BY DEPTH ORDER BY DEPTH;

-- 4. Empty anchor: 0 rows
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=999
 UNION SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT COUNT(*) AS REACHABLE FROM R;

-- 5. Using the same recursive result from two consumers
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG) UNION ALL SELECT N+1 FROM R WHERE N<3
) SELECT A.N AS A,B.N AS B FROM R A,R B WHERE A.N=B.N ORDER BY A.N;

-- 6. Stating DECIMAL precision and scale
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS DECIMAL(12,2))
 UNION ALL SELECT CAST(N+0.25 AS DECIMAL(12,2)) FROM R WHERE N<1.50
) SELECT N FROM R ORDER BY N;

-- 7. Bidirectional traversal: block node revisits and keep the original edge direction F/R
WITH RECURSIVE
ARCS AS (
 SELECT edge_id,source_id AS from_id,target_id AS to_id,'F' AS direction
 FROM M89_G_EDGE WHERE kb_id=1 AND state='APPROVED'
 UNION ALL
 SELECT edge_id,target_id AS from_id,source_id AS to_id,'R' AS direction
 FROM M89_G_EDGE WHERE kb_id=1 AND state='APPROVED'
),
W(NODE_ID,DEPTH,NODE_PATH,EDGE_PATH) AS (
 SELECT node_id,CAST(0 AS LONG),
        CAST('|' || CAST(node_id AS VARCHAR(20)) || '|' AS VARCHAR(1024)),
        CAST('@' AS VARCHAR(1024))
 FROM M89_G_NODE WHERE kb_id=1 AND node_id=1
 UNION ALL
 SELECT A.to_id,W.depth+1,
        CAST(W.node_path || CAST(A.to_id AS VARCHAR(20)) || '|' AS VARCHAR(1024)),
        CAST(W.edge_path || '/' || CAST(A.edge_id AS VARCHAR(20)) || A.direction AS VARCHAR(1024))
 FROM W,ARCS A
 WHERE A.from_id=W.node_id AND W.depth<2
   AND INSTR(W.node_path,'|' || CAST(A.to_id AS VARCHAR(20)) || '|')=0
)
SELECT NODE_ID,DEPTH,NODE_PATH,EDGE_PATH FROM W ORDER BY DEPTH,NODE_ID,EDGE_PATH;

-- 8. Reverse PART_OF only: pump 1 and its component 2
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=1
 UNION
 SELECT E.source_id FROM R,M89_G_EDGE E
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.predicate_id=1001 AND E.target_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

</details>

### Expected Results

| Example | Result to check |
|---|---|
| Numeric iteration | 1,2,3,4,5 |
| Forward UNION | Nodes 1,2,3. The parallel edge and the 2↔3 cycle are removed as accumulated duplicates |
| UNION ALL at depth 2 | Row counts at depth 0/1/2 are 1/3/1. Several paths to the same node are kept |
| Nonexistent start point 999 | COUNT=0 |
| Two consumers | (1,1),(2,2),(3,3) |
| DECIMAL | 1,1.25,1.5. The DECIMAL(12,2) domain is preserved |
| Bidirectional paths | 9 paths over distinct nodes 1, 2, 3, 4. No node is revisited within one path |
| Reverse PART_OF | Pump 1 and component 2 |

Wrapping NODE_PATH in separators, as in `|1|`, keeps 1 and 11 from being confused. The `INSTR`
check blocks only revisits within the current path and leaves reaching the same node by a
different path alone.

EDGE_PATH keeps the relationship ID together with the original direction as `F` or `R`.

`F` means the traversal followed the stored source→target direction, and `R` **marks a traversal
in the opposite direction**. Moving by `R` does not invert the meaning of the original
assertion.

For example, moving in reverse from the pump to the bearing still leaves the source assertion as
`bearing PART_OF pump`.

To show only one shortest path, pick a representative from the final result using depth and a
stable path key. Finding a single shortest node and enumerating every path differ in both cost
and result.

Section 11.6 uses this approach to select a representative path per document.
