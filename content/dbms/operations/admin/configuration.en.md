---
type: dbms
title: "Change and verify server settings"
weight: 40
toc: true
description: "If editing the configuration file has no effect, check which server uses it, whether a restart is needed, and which session settings apply."
aliases:
  - /dbms/operations-configuration-recovery/configuration/
  - /dbms-9.0/operations-configuration-recovery/configuration/
---

{{< dbms_since >}}

| Symptom | First checks | Next step |
|---|---|---|
| The running value stays the same after editing the file | Instance home and the configuration file in use | [Check whether a restart is required](#runtime-changes-and-restarts-ref) |
| The old value returns after a restart | Whether the runtime change was saved in the file | Compare the desired value with the previous configuration |
| Only one app shows a different time | Session and connection pool time zones | [Check the effective session settings](#server-timezone) |
| Resource limits stay the same under Express | [Settings fixed by the license](/dbms/operations/license/) | Check what the edition allows you to change |

For example, on Standard Edition you can enable or disable the PVO cache and change its memory limit while the server is running. Changing the shard count requires a restart. Look up the exact key in [PVO cache settings](/dbms/reference/configuration/pvo-cache/) and the [server configuration reference](/dbms/reference/configuration/configuration/).

<a id="file-config-configuration"></a>

## Configuration file {#configuration-file}

The default configuration file is `$MACHBASE_HOME/conf/machbase.conf`. A package or service configuration may use another file, so check the startup command and actual environment.

Record the following information before you change any settings.

- File path, owner, and permissions
- The property's current value in the file and in `V$PROPERTY`
- Units and allowed range
- Whether it can change at runtime and whether a restart is required
- Affected nodes and instances
- Rollback value and validation SQL

Do not include passwords, AUTH KEYs, or license contents in ordinary configuration backups or work logs.

<a id="alter-start-restart-configuration-runtime"></a>

<a id="runtime-changes-and-restarts-ref"></a>

## Runtime changes and restarts {#runtime-changes-and-restarts}

`ALTER SYSTEM SET` changes only supported runtime properties. Do not attempt to change an arbitrary property just because a sample command appears in the documentation.

```sql
SELECT NAME, VALUE FROM V$PROPERTY ORDER BY NAME;
```

1. Check the configuration reference for dynamic change support.
2. Define the maintenance scope and affected connections and queries.
3. Save the current value.
4. Change one property at a time in a test environment or under limited load.
5. Compare response time, throughput, memory, I/O, and errors.
6. Write the chosen value to the configuration file so it persists after a restart.
7. After restarting, verify the setting with `V$PROPERTY` and a functional test.

<a id="parameters-configuration"></a>

<a id="find-a-configuration-property-ref"></a>

## Find a configuration property {#find-a-configuration-property}

```sql
SELECT NAME, VALUE FROM V$PROPERTY
WHERE NAME LIKE 'PVO_CACHE%' ORDER BY NAME;
```

If the query returns no rows, check the spelling, server version, edition, and whether the key is still supported. See [version changes](/dbms/reference/support-scope-constraints/compatibility-version/) to distinguish obsolete settings that are ignored from those that raise an error. If you know the exact name, query `NAME = '...'`. Do not guess based on similar property names.

<a id="memory-configuration"></a>

<a id="memory-configuration-2-ref"></a>

## Memory configuration {#memory-configuration-2}

Budget for the process limit, tablespaces, caches, input buffers, and temporary memory for queries and sessions together. Leave enough memory for the OS and other processes on the same host.

- Resident and available memory under normal and peak workloads
- Whether swapping occurs and when it increases
- Concurrent queries, Appenders, and sessions
- Cache usage, including PVO, Min-Max, LOOKUP, and VOLATILE
- Temporary operations such as index creation, sorting, and aggregation

Do not apply a fixed ratio or sample byte value without validating it for your workload.

<a id="network-session-configuration"></a>

<a id="network-and-sessions-ref"></a>

## Network and sessions {#network-and-sessions}

Set the listener address, port, session limit, and connection and query timeouts according to application connection counts and failure isolation needs. Verify firewall and binding settings separately. Check for connection leaks and review the connection pool before raising the session limit.

```sql
SELECT ID, USER_NAME, USER_IP, LOGIN_TIME, CLIENT_TYPE
FROM V$SESSION ORDER BY LOGIN_TIME DESC;
```

<a id="storage-checkpoint-configuration"></a>

<a id="storage-and-checkpoints-ref"></a>

## Storage and checkpoints {#storage-and-checkpoints}

Settings for `DBS_PATH`, checkpoints, direct I/O, and I/O threads directly affect data location and recovery time. Do not move production data files manually or guess alternative paths.

- Verify the actual data and backup paths and file systems.
- Compare checkpoint duration and device latency over the same period.
- Prepare outage and recovery procedures for settings that require a restart.
- After a change, verify normal restart, backup, and restore operations.

<a id="timezone"></a>

## Time zones {#time-zones}

{{< dbms_since "v9.0.0" >}} The example below displays the same UTC instant in different regions.

{{< dbms-lab "timezone" "Compare the same instant in UTC, Seoul, New York, and Berlin" >}}

If timestamps differ by nine hours, compare the original timestamp of one record with the time zones of the input tool and query session. For example, 00:00 UTC and 09:00 KST denote the same instant. Reingesting a record when only its local display differs can cause duplicates. Check the epoch unit and `DATETIME` precision as well.

<a id="timezone-server-configuration"></a>
<a id="timezone-timezone-server-configuration"></a>

<a id="server-timezone"></a>

## Server and session time zones {#server-and-session-time-zones}

Distinguish the server's default time zone from the session time zone selected by the client. Specify the time zone for application string input and output through supported connection options. Verify it in a new connection with `SHOW TIMEZONE` and a sample `DATETIME` query. See [Time Zone Configuration](/dbms/reference/configuration/configuration-timezone/) for setup. Existing connections do not automatically change their session settings.

<a id="machsql-z"></a>
<a id="timezone-machsql-z"></a>

## machsql `-z` {#machsql--z}

The examples assume `MACH_SAMPLE_PASSWORD` holds the practice account password. Command arguments may appear in the process list, so take care on shared hosts. To enter the password at an interactive machsql prompt, omit `-p "$MACH_SAMPLE_PASSWORD"`.

```bash
"$MACHBASE_HOME/bin/machsql" -s 127.0.0.1 -P 5656 \
  -u APP_USER -p "$MACH_SAMPLE_PASSWORD" -z +0900
```

Use sample values to verify that input and output strings are interpreted and displayed with the specified offset.

<a id="machloader-z"></a>
<a id="timezone-machloader-z"></a>

## machloader `-z` {#machloader--z}

This command writes data. Use an empty practice table and a file without a header.

```bash
"$MACHBASE_HOME/bin/machloader" -s 127.0.0.1 -P 5656 \
  -u APP_USER -p "$MACH_SAMPLE_PASSWORD" -z +0900 \
  -i -t SENSOR_LOG -d /data/sensor.csv
```

Document both the time zone and date format of the source CSV.

<a id="connection-cli-jdbc-net-timezone"></a>
<a id="timezone-connection-cli-jdbc-net-timezone"></a>

<a id="sdk-connection-timezone"></a>

## SDK connection time zones {#sdk-connection-time-zones}

See [development and integration](/dbms/connect/) for the SDK connection options. Compare how a fresh connection and a reused pool connection display the same sample timestamp.

## Change record {#change-record}

| Item | Record |
|------|------|
| Target | Host, instance, node, database |
| Change | Property, old value, and new value |
| Rationale | Baseline and target |
| When the change takes effect | At runtime or after a restart |
| Validation | SQL, workload, and OS metrics |
| Rollback | Values, execution order, and responsible operator |

Do not treat unverified recommendations or defaults from older releases as current settings.
