---
type: dbms
title: Trace equipment relationships with recursive SQL
weight: 50
nextstep: ai-search/graph-search
toc: true
description: Start at a bearing, find connected equipment and symptoms, and handle repeated visits to the same node.
aliases:
  - /dbms/ai-search-graphrag/recursive-sql/
  - /dbms-9.0/ai-search-graphrag/recursive-sql/
---

{{< dbms_since "v9.0.0" >}}

## Decide what each result represents {#decide-what-each-result-represents}

Start by [preparing the five graph tables](/dbms/ai-search/knowledge-model/#setup). You can run the first SELECT, which generates the numbers 1 through 5, without any tables.

For a **list of reachable nodes**, return just the ID so duplicates can collapse. For **individual paths**, several routes may lead to the same node. Specify a depth limit and a condition that prevents cycles.

[Find three nodes from a bearing](/dbms/cookbook/graph/) · [Join TAG data after a hierarchy search](/dbms/cookbook/building/)

## How traversal works {#how-traversal-works}

A recursive CTE uses the result of the previous iteration as the input to the next one.

Below, `cte_name` names an intermediate result scoped to one statement. The first SELECT defines the starting point and the second defines how to advance.

```sql
WITH RECURSIVE cte_name(col1, col2) AS (
    -- Anchor for the initial working set
    SELECT ...
    UNION ALL
    -- Recursive term reading the previous working set
    SELECT ... FROM cte_name ... WHERE ...
)
SELECT ... FROM cte_name;
```

The `...` in the block above is for explaining the syntax; do not run it as it is. The SQL from the numeric example onward is runnable.

1. The anchor runs and produces the first working set.
2. The recursive term reads the previous working set and produces the next one.
3. Iteration stops when the next working set is empty.
4. The final SELECT reads the accumulated result. Specify a final `ORDER BY` when you need a display order.

| Set operator | Behavior | What to watch for in cycles |
|---|---|---|
| `UNION` | Does not add a row equal to an **entire output tuple** already accumulated | Emitting only node_id removes revisits of the same node |
| `UNION ALL` | Adds duplicates as they are | You must write termination using depth, visited path, or a business predicate |

Deduplication works on the **entire output tuple**. So when `UNION` emits `(node_id,depth)`, `(2,0)` and `(2,2)` remain distinct tuples. A cycle whose depth keeps growing does not end on its own just because you used `UNION`.

NULL is subject to deduplication as well. Declaring the type, as in `CAST(NULL AS LONG)`, is safer than an untyped NULL.

Write the anchor and the recursive term with the same column count and order, and with compatible types. For string paths and DECIMAL, state the width and precision on both sides, as in the examples below.

Reading the same recursive CTE several times in one statement shares that producer's result. That does not mean a plain non-recursive CTE is always materialized exactly once.

## Relationship Traversal Exercise {#relationship-traversal-exercise}

[Download 89_recursive_queries.sql](/assets/dbms/en/9.0/89_recursive_queries.sql)

Connect to the same database with the same account you used for `89_graph_setup.sql`. The file contains eight SELECT statements. You can run them repeatedly without recreating the tables.

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_recursive_queries.sql
```

The [previous filename, example-4-1.sql](/assets/dbms/en/9.0/example-4-1.sql), contains the same SQL. Choose either file.

In the forward traversal with `UNION`, bearing 2 reaches pump 1 via both edges 101 and 105. If the output contains only node IDs, 1 appears once. The depth-limited `UNION ALL` example keeps each path, so the pump appears twice at depth 1.

The short examples here demonstrate traversal rules. [Relationship search](/dbms/ai-search/graph-search/) adds checks for document publication and current versions. In both exercises, your application must apply the actual site and user access lists separately.

<details>
<summary>Show the full code</summary>

```sql
-- 1. Generate numbers without a model or table.
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG)
 UNION ALL SELECT N+1 FROM R WHERE N<5
) SELECT N FROM R ORDER BY N;

-- 2. Traverse forward from bearing 2 to 1, 2, 3. UNION removes duplicates and the 2↔3 cycle.
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION
 SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;

-- 3. UNION ALL with a depth limit returns 1, 3, and 1 row at depths 0, 1, and 2.
WITH RECURSIVE R(NODE_ID,DEPTH) AS (
 SELECT node_id,CAST(0 AS LONG) FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION ALL
 SELECT E.target_id,R.depth+1 FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id AND R.depth<2
) SELECT DEPTH,COUNT(*) AS ROWS_AT_DEPTH FROM R GROUP BY DEPTH ORDER BY DEPTH;

-- 4. Empty anchor returns no rows.
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=999
 UNION SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT COUNT(*) AS REACHABLE FROM R;

-- 5. Use one recursive result in two places.
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG) UNION ALL SELECT N+1 FROM R WHERE N<3
) SELECT A.N AS A,B.N AS B FROM R A,R B WHERE A.N=B.N ORDER BY A.N;

-- 6. Specify DECIMAL precision and scale.
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS DECIMAL(12,2))
 UNION ALL SELECT CAST(N+0.25 AS DECIMAL(12,2)) FROM R WHERE N<1.50
) SELECT N FROM R ORDER BY N;

-- 7. Traverse both ways without revisiting nodes. Keep the original F/R direction.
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

-- 8. Follow PART_OF in reverse to find pump 1 and its part 2.
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=1
 UNION
 SELECT E.source_id FROM R,M89_G_EDGE E
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.predicate_id=1001 AND E.target_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

</details>

### Expected Results {#expected-results}

| Example | Expected result |
|---|---|
| Numeric iteration | 1,2,3,4,5 |
| Forward UNION | Nodes 1,2,3. The parallel edge and the 2↔3 cycle are removed as accumulated duplicates |
| UNION ALL at depth 2 | Row counts at depth 0/1/2 are 1/3/1. Several paths to the same node are kept |
| Nonexistent start point 999 | COUNT=0 |
| Two consumers | (1,1),(2,2),(3,3) |
| DECIMAL | 1,1.25,1.5. The DECIMAL(12,2) domain is preserved |
| Bidirectional paths | 9 paths over distinct nodes 1, 2, 3, 4. No node is revisited within one path |
| Reverse PART_OF | Pump 1 and component 2 |

The five rows across the depths (1 + 3 + 1) become **three grouped rows, one per depth**, in the final SQL result. The [Python prepared statement](/dbms/ai-search/application-integration/) reads each row before grouping and gets five rows at the same depth limit. Distinguish nodes, paths, and aggregate rows when comparing counts.

Surround each ID in NODE_PATH with delimiters such as `|1|` to distinguish 1 from 11. The `INSTR` check
prevents revisits within the current path while allowing a different path to reach the same node.

EDGE_PATH records each relationship ID and its direction as `F` or `R`.

`F` means the traversal followed the stored source→target direction, and `R` **marks a traversal in the opposite direction**. Moving by `R` does not invert the meaning of the original assertion.

For example, following a reverse edge from the pump to the bearing still leaves the original statement `Bearing PART_OF Pump` intact.

To show only one shortest path, pick a representative from the final result using depth and a stable path key. Finding a single shortest node and enumerating every path differ in both cost and result.

[Relationship search](/dbms/ai-search/graph-search/) uses this approach to choose a representative path per document.
