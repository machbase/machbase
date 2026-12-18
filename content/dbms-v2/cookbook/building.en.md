---
type: dbms-v2
toc: true
title: Avoid double counting a building’s energy use
weight: 150
description: Find daily consumption for a building where two units share meter M5. One SQL statement finds the equipment and aggregates the meter readings.
nextstep: cookbook/validate-csv
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

If you already set up this data for [the building and equipment exercise](/dbms-v2/tables/tag/patterns-scenarios/#building-sensors), check the existing rows and skip setup. Otherwise, [prepare the hierarchy and readings for building 4](/assets/dbms-v2/cookbook/building-setup.sql). `BIM_NODE` is a TRANSACTION table and `BIM_USAGE` is a TAG table. Run everything from `WITH RECURSIVE` through the final SELECT as one statement.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/building.sql)

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT COUNT(*) AS samples, SUM(d.value) AS total_value
FROM BIM_USAGE d
WHERE d.name IN (SELECT sensor FROM tree WHERE sensor IS NOT NULL)
  AND d.time >= TO_DATE('2026-01-01')
  AND d.time < TO_DATE('2026-01-02');
```

## Reading the result {#reading-the-result}

| Aggregation scope | Readings | Sum |
|---|---:|---:|
| **Single row returned by this query** · unique meters | 2 | 11 |
| For comparison, sum of the two per-unit rows | 4 | 22 |

M5 reports 2 and 9 for the period. Adding each once gives 11. A report for units 5 and 7 may show 11 for each, but adding those totals counts the same meter twice. M9 is outside the building and is excluded.

{{< v2-lab "hierarchy" "Compare ways to aggregate a shared meter" "" >}}

## Apply this to your data {#apply-this-to-your-data}

To keep M6 in the list even with no readings, deduplicate names first and put the time condition in the ON clause of a LEFT JOIN. Count readings with COUNT(d.name).

[Add alarm history and equipment state](/dbms-v2/tables/tag/patterns-scenarios/#building-sensors)

Once the other recipes using this data are complete, [remove the building tables](/assets/dbms-v2/cookbook/building-cleanup.sql).
