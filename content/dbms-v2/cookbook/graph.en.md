---
type: dbms-v2
toc: true
title: Trace a bearing to its pump and inspection records
weight: 230
description: Even without a serial number in the question, you can find equipment and symptoms connected to a part.
nextstep: cookbook/storage-limit
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-figure "rag" >}}

## Inputs and prerequisites {#inputs-and-prerequisites}

Run [the graph setup script](/assets/dbms-v2/en/9.0/89_graph_setup.sql) once to create the `M89_G_` tables. Start at node 2 in knowledge base 1 and follow approved relationships. The final list shows only published nodes.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/graph.sql)

```sql
WITH RECURSIVE related(id) AS (
    SELECT node_id FROM M89_G_NODE WHERE kb_id = 1 AND node_id = 2
    UNION
    SELECT e.target_id FROM M89_G_EDGE e, related r
    WHERE e.kb_id = 1 AND e.state = 'APPROVED' AND e.source_id = r.id
)
SELECT n.node_id, n.label
FROM M89_G_NODE n JOIN related r ON n.node_id = r.id
WHERE n.kb_id = 1 AND n.state = 'PUBLISHED'
ORDER BY n.node_id;
```

## Reading the result {#reading-the-result}

| Node ID | Name |
|---:|---|
| 1 | Pump P-101 |
| 2 | Bearing |
| 3 | Bearing vibration |

The result includes starting node 2. Because the full row consists of a node ID, `UNION` removes repeated IDs even when edges repeat or form a cycle. If you add depth, the same node can produce distinct rows. Limit depth or track visited nodes separately.

## Apply this to your data {#apply-this-to-your-data}

`PUBLISHED` filters only the final list. To prevent traversal through unpublished nodes, check publication status and read access on the starting node and on the destination at every step.

A name match alone cannot tell you which maintenance procedure applies. Check the direction of the relationship, the knowledge base, publication status, and the latest supporting passage.

[Connect relationships to source passages](/dbms-v2/ai-search/graph-search/)

After all graph exercises, [remove only the `M89_G_` tables](/dbms-v2/ai-search/troubleshooting/#clean-up) you created.
