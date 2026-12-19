---
type: dbms
title: What to store in VOLATILE
weight: 10
toc: true
description: Share current state and temporary aggregates across sessions and decide whether you can rebuild them after a restart.
nextstep: tables/volatile/table-structure-schema
aliases:
  - /dbms/volatile-table-usage/overview-use-criteria/
  - /dbms/volatile-table-usage/patterns-scenarios/
  - /dbms/volatile-table-usage/state-cache-temporary-aggregation/
  - /dbms-9.0/volatile-table-usage/overview-use-criteria/
  - /dbms-9.0/volatile-table-usage/patterns-scenarios/
  - /dbms-9.0/volatile-table-usage/state-cache-temporary-aggregation/
---

{{< dbms_since "v8.5.0" >}}

If this table is empty, can you reconstruct the last temperature and operating state from the source?
If so, VOLATILE can serve as a current-state cache. First record one-time alarms and audit history
in a persistent table such as [LOG](/dbms/tables/log/).

| Situation | VOLATILE state |
|---|---|
| Collector disconnected | While the server runs, the rows remain available to other connections |
| Server restarted | Only the definition remains. The table is empty. |
| Source reloaded | You can display the verified latest state of each device |

<a id="overview-volatile-characteristics"></a>

## VOLATILE table characteristics {#volatile-table-characteristics}

Create a VOLATILE table with `CREATE VOLATILE TABLE`.

```sql
CREATE VOLATILE TABLE ch10_overview (
    sensor_id  VARCHAR(64) PRIMARY KEY,
    value      DOUBLE,
    updated_at DATETIME
);
```

VOLATILE tables have the following characteristics.

| Item | Description |
|------|------|
| Main uses | Current-state caches, temporary aggregates, and intermediate results |
| Storage | Memory |
| Data after restart | Lost |
| Sharing scope | Server-wide |
| Key | Optional PRIMARY KEY |
| Main features | UPDATE, DELETE, `ON DUPLICATE KEY UPDATE`, and red-black tree indexes |
| Backup | Unsupported |

<a id="overview-volatile-use-criteria"></a>
<a id="use-cases-volatile"></a>

## When to use this table {#when-to-use-this-table}

Consider VOLATILE under the following conditions.

- Data may be lost after a server restart.
- Data can be recalculated or rebuilt from its source at any time.
- Current state, recent aggregates, or temporary results require fast queries.
- Multiple sessions need to share the same temporary state.
- In-memory response time is more important than disk persistence.

The following example maintains the latest sensor state.

```sql
INSERT INTO ch10_overview VALUES ('TEMP-01', 23.5, NOW)
ON DUPLICATE KEY UPDATE SET value = 23.5, updated_at = NOW;

SELECT *
FROM ch10_overview
WHERE sensor_id = 'TEMP-01';

-- Clean up because the next section reuses this name.
DROP TABLE ch10_overview;
```

### Usage patterns {#usage-patterns}

| Pattern | key | Source for rebuilding | Recommended expiration method |
|------|-----|-------------|----------------|
| Latest device state | Device ID | TAG or LOG | Update the same key |
| Short-interval aggregates | Target and time bucket | TAG or LOG | Replace or rebuild the bucket |
| Job progress | Job ID | Job system | Delete the key after completion |
| Temporary query cache | Request or object ID | Persistent table | Rebuild the entire cache |

For current-state updates, see [Data Ingestion and Modification](/dbms/tables/volatile/data-input-mutation/). For
temporary aggregates, see [Queries and Analysis](/dbms/tables/volatile/query-analysis/).

<a id="overview-volatile-not-use"></a>

## When to consider other tables {#when-to-consider-other-tables}

Use another table type for the following requirements.

| Requirement | Recommended table |
|----------|-------------|
| Source data that must survive a restart | TAG or LOG |
| Persistent reference data, such as code lists or device master data | LOOKUP |
| Business data requiring transactions and relational updates | TRANSACTION |
| Time-series data for long-term analysis | TAG |

Data held only in VOLATILE cannot be recovered after a server shutdown. Use TAG, LOG, LOOKUP or
TRANSACTION to persist important data and reserve VOLATILE for caches and intermediate results.

<a id="overview-volatile-design-flow"></a>

## Design sequence {#design-sequence}

Make the following decisions when designing a VOLATILE table.

1. Confirm that the data can be rebuilt.
2. Decide whether a PRIMARY KEY is required.
3. Estimate the row count and memory usage.
4. Prepare an initial load procedure for use after restart.
5. Save results that must be retained to persistent tables through explicit application writes.
   There is no dedicated flush command that persists a VOLATILE table.

For schema and PRIMARY KEY design, see [Table structure and schema](/dbms/tables/volatile/table-structure-schema/).
For restart handling, see [Restart and data loss](/dbms/tables/volatile/operations-lifecycle/).
