---
type: dbms-v2
title: "PVO statement cache settings and status"
weight: 40
toc: true
original: /dbms/reference/configuration/pvo-cache/
description: "Distinguish configured limits and actual cache usage from SQL plan counts and active handles."
nextstep: reference/system-catalog/virtual-table-full
---

Does the previous temperature still appear after you refresh the dashboard? The PVO statement cache reuses execution plans prepared by parsing, validating and optimizing SQL. The server reads the rows again using the current conditions and the [transaction’s read point](/dbms-v2/architecture/visibility/). If the value stays the same, check the bind values, time range and connection’s transaction first.

{{< dbms_since >}}

This is a global cache in **Standard Edition**. The result cache in 8.5 stored different information. Before migrating settings from the [result cache retired in 8.7](/dbms-v2/reference/configuration/configuration/#removed-properties-870), check what they controlled.

| Question | Where to look |
|---|---|
| Which limits are set? | Compare each effective value with its built-in default in [V$PROPERTY](#checking-cache-settings). |
| Are plans being reused? | Changes in `CACHE_HIT` and `CACHE_MISS` in [V$PVO_CACHE_STAT](/dbms-v2/reference/system-catalog/virtual-table-full/#vpvo_cache_stat) |
| Does one SQL statement need several plans? | `HANDLE_COUNT` and `BUSY_COUNT` in [V$PVO_CACHE_LIST](/dbms-v2/reference/system-catalog/virtual-table-full/#vpvo_cache_list) |
| Are entries evicted often to make room for new allocations? | Check `EVICT_COUNT` together with the memory and entry limits. |

## Properties {#properties}

| Property | Default | Scope | Dynamic change | Description |
|----------|--------|------|----------|------|
| `PVO_CACHE_ENABLE` | 1 | 0~1 | Yes | Enables PVO Cache. 0=disabled, 1=enabled |
| `PVO_CACHE_MAX_MEMORY_SIZE` | 268435456 | 32768~2^64-1 | Yes | Maximum total PVO cache memory in bytes. The default is 256 MiB. |
| `PVO_CACHE_SHARD_COUNT` | 16 | 1~256 | No | Number of cache shards. Requires a server restart |
| `PVO_CACHE_MAX_SQL_ENTRIES` | 0 | 0~2^64-1 | Yes | Maximum cached SQL entries. 0=unlimited |
| `PVO_CACHE_MAX_PLANS_PER_SQL` | 512 | 1~512 | Yes | Maximum plans (handles) per SQL statement |

## Property details {#property-details}

### PVO_CACHE_ENABLE {#pvo_cache_enable}

Controls whether PVO Statement Cache is enabled.

```
PVO_CACHE_ENABLE = 1
```

### PVO_CACHE_MAX_MEMORY_SIZE {#pvo_cache_max_memory_size}

Maximum total memory, in bytes, available to PVO Cache. The value is distributed evenly across `PVO_CACHE_SHARD_COUNT` shards.

```
PVO_CACHE_MAX_MEMORY_SIZE = 536870912   # 512MB
```

### PVO_CACHE_SHARD_COUNT {#pvo_cache_shard_count}

Number of internal cache shards. This setting applies at initialization and requires a server restart. Increasing the shard count can reduce lock contention with many concurrent connections.

```
PVO_CACHE_SHARD_COUNT = 32
```

### PVO_CACHE_MAX_SQL_ENTRIES {#pvo_cache_max_sql_entries}

Maximum number of SQL entries retained in PVO Cache. 0 means unlimited. A configured limit is distributed across the shards.

```
PVO_CACHE_MAX_SQL_ENTRIES = 10000
```

### PVO_CACHE_MAX_PLANS_PER_SQL {#pvo_cache_max_plans_per_sql}

This is the maximum number of plans the cache can keep for one SQL statement. Different bind parameter types can generate different plans for the same SQL.

```
PVO_CACHE_MAX_PLANS_PER_SQL = 256
```

## Dynamic change {#dynamic-change}

{{< callout type="warning" >}}
These commands also affect other users sharing the cache on this server. For diagnosis alone, go to [read-only queries](#checking-cache-settings). Before changing anything, verify the `ALTER SYSTEM` privilege and current values. Execute only the commands you need.
{{< /callout >}}

Use `ALTER SYSTEM SET` to apply properties that can be changed without a server restart.

```sql
-- Enable PVO Cache
ALTER SYSTEM SET PVO_CACHE_ENABLE = 1;

-- Set maximum memory to 512MB
ALTER SYSTEM SET PVO_CACHE_MAX_MEMORY_SIZE = 536870912;

-- Limit the number of SQL entries
ALTER SYSTEM SET PVO_CACHE_MAX_SQL_ENTRIES = 5000;
```

## Clearing the cache {#clearing-the-cache}

The following command clears stored PVO execution plans. Subsequent queries prepare the plans they need again. If an existing connection keeps returning the same value, investigate the cause before clearing the cache.

```sql
ALTER SYSTEM FLUSH PVO_CACHE;
```

## Checking cache settings {#checking-cache-settings}

A runtime change since the last server startup can make `VALUE` differ from `DEFLT`. The first query below shows the effective settings. The second compares them with the defaults.

```sql
SELECT name, value
  FROM v$property
 WHERE name LIKE 'PVO_CACHE%'
 ORDER BY name;
```

```sql
SELECT name, value, deflt
FROM v$property
WHERE name LIKE 'PVO_CACHE%'
ORDER BY name;
```

### Compare the whole cache with individual SQL statements {#compare-the-whole-cache-with-individual-sql-statements}

```sql
SELECT cache_entry_count, cache_handle_count, cache_memory_usage,
       cache_max_memory_size, cache_hit, cache_miss,
       build_fail, evict_count, flush_count
FROM v$pvo_cache_stat;

SELECT handle_count, busy_count, hit_count, build_in_progress
FROM v$pvo_cache_list
ORDER BY hit_count DESC LIMIT 5;
```

| Observation | Interpretation and next check |
|---|---|
| `CACHE_HANDLE_COUNT` exceeds `CACHE_ENTRY_COUNT` | One SQL statement can have several execution plans. Compare `HANDLE_COUNT` for each statement. |
| Both `CACHE_HIT` and `CACHE_MISS` are high | Cumulative totals alone reveal little about recent changes. Compare the differences over the observation period on the same server. |
| `EVICT_COUNT` increases | Compare `CACHE_MEMORY_USAGE` and `CACHE_MAX_MEMORY_SIZE` in the same units and check the entry limit as well. |
| `FLUSH_COUNT` increases | Check whether an administrator cleared the cache or DDL ran at that time. |

The second query shows how many plans each statement holds and how many are busy, without displaying the SQL text. To identify a statement, inspect `QUERY` only as needed and mask input values in shared materials. To retain changes after a restart, record them in that server’s configuration file.
