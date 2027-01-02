---
type: dbms
title: "Find server settings"
weight: 20
toc: true
description: "Compare the startup configuration and built-in defaults with current server and session values. Check where each setting applies."
nextstep: reference/configuration/configuration
aliases:
  - /dbms-9.0/reference/configuration/
---

**Server configuration** controls the listening port, memory limits, storage locations and other
operating conditions. A setting in a file can differ from the active value after a runtime
change or before a required restart.

If an equipment data collector cannot connect, first check the target address and **the port the server actually uses**. On a two-instance host, you can inadvertently edit one instance’s configuration file and read back the other instance’s settings. If you cannot run SQL, start with [Server startup and connection diagnostics](/dbms/troubleshooting/server-connection/).

{{< dbms-path "Check configuration in order" "Server home and port" "Edition and license" "Server defaults and active values" "Session values" "How to change settings" >}}

{{< dbms_since >}}

The server reads `$MACHBASE_HOME/conf/machbase.conf` at startup. Values in the distributed file, built-in server defaults, settings in effect on the running server and values used by a connection can differ.

| Situation | Check first |
|---|---|
| Cannot connect to port 5656 | [PORT_NO and BIND_IP_ADDRESS](/dbms/reference/configuration/configuration/#basic-server-settings), or the [Broker service port](/dbms/reference/configuration/configuration-2/#broker-settings) in Cluster |
| Dashboard queries stop or a schema change waits | [Three timeout settings](/dbms/reference/configuration/configuration/#timeout-scope) and [per-connection values](/dbms/reference/system-catalog/virtual/#vsession) |
| The memory limit shows 16 TiB | [Configured limits and current usage](/dbms/reference/configuration/configuration/#memory-budget), [Express policy](/dbms/operations/license/) |
| A date appears one day early | [Session time zone and input offset](/dbms/reference/configuration/configuration-timezone/#session-zone) |
| Overall disk usage differs from the Express warning | [Storage ratios and DBS usage](/dbms/reference/system-catalog/virtual/#vstorage_usage) |
| Reading even a few file rows needs temporary space | [Temporary space for remote READ](/dbms/reference/configuration/configuration/#read-remote-properties) and [partial read conditions](/dbms/files/read/remote-read/ranges/#conditions) |

## Subsections {#subsections}

| Section | Description |
|------|------|
| [Configuration reference](/dbms/reference/configuration/configuration/) | Key Standard settings, units and which settings can change at runtime |
| [Cluster configuration reference](/dbms/reference/configuration/configuration-2/) | Connection purposes and ports for Coordinator, Deployer, Lookup, Broker and Warehouse |
| [PVO cache settings](/dbms/reference/configuration/pvo-cache/) | SQL execution plan cache (PVO Statement Cache) properties |
| [Time zone configuration](/dbms/reference/configuration/configuration-timezone/) | Time zone properties and settings for each client |

## Checking property values {#checking-property-values}

Verify the type and version of the connected server first. You can use the following query in 9.0.

```sql
SELECT edition, binary_signature, tx_savepoints FROM v$version;
```

`EDITION` identifies the server edition. In Standard, for example, a `TX_SAVEPOINTS` value of 1 indicates savepoint support. Check [license information](/dbms/reference/system-catalog/virtual/#vlicense_info) separately to see whether Express applies and to find the storage limit.

Query the `v$property` system view to check current property values while the server is running.

```sql
-- Query all properties
SELECT name, value, type FROM v$property ORDER BY name;

-- Query a specific property
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'PORT_NO';
```

Select only the settings you want to compare to see their current values alongside the server’s built-in defaults.

```sql
SELECT name, value, type, deflt, min, max
FROM v$property
WHERE name IN ('PORT_NO', 'MAX_SESSION_COUNT', 'SESSION_IDLE_TIMEOUT_SEC',
               'SESSION_QUERY_TIMEOUT_SEC', 'DDL_LOCK_TIMEOUT', 'SQL_LOGGING')
ORDER BY name;
```

| Display | How to read it |
|---|---|
| `VALUE` | Value used by the connected server. Check [V$SESSION](/dbms/reference/system-catalog/virtual/#vsession) for session overrides. |
| `DEFLT` | Server’s built-in default, independent of the value in the configuration file |
| `TYPE` | Setting type. BOOLEAN can appear as `TRUE` or `FALSE`. |
| `MIN`·`MAX` | Permitted numeric range. May be NULL for text and BOOLEAN settings. This does not indicate whether a runtime change is allowed. |

For example, even if `DEFLT` is 5656 for `PORT_NO`, clients must use the actual port if `VALUE` differs. If the current and default values match, this query alone cannot tell you whether the file explicitly sets that value. See the [page cache configuration example](/dbms/reference/configuration/configuration/#memory-budget).

## Settings you can change at runtime {#settings-you-can-change-at-runtime}

The examples below **change server-wide settings**. Skip them for a read-only check. Verify that you are `SYS` or have the `ALTER` privilege on the target database. In a dedicated practice environment, execute only the statement you need. Record the current `VALUE` first and check [settings you can change at runtime and their restrictions](/dbms/reference/configuration/configuration/#dynamic-keys).

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET PVO_CACHE_MAX_MEMORY_SIZE = 536870912;
```

Recheck `VALUE` in `V$PROPERTY` on the same server. Restore the previous value after testing. To keep the setting across restarts, update that node’s configuration file too. If `ERR-02290` occurs, check whether the key can change at runtime and whether the license fixes its value.

## SQL logging {#sql-logging}

See [SQL_LOGGING](/dbms/reference/configuration/configuration/#sql_logging) for SQL trace logging and the server default for new sessions.

## IVF memory settings {#ivf-memory-settings}

[VECTOR_IVF_MEMORY_LIMIT](/dbms/reference/configuration/configuration/#vector_ivf_memory_limit) is the IVF-only memory budget applied at server startup.
