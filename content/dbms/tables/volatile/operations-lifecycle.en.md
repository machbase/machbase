---
type: dbms
title: Rebuild a VOLATILE cache after restart
weight: 70
toc: true
description: Separate initial installation from restart, load the latest state per device, and verify row counts and timestamps.
nextstep: tables/volatile/constraints-errors-troubleshooting
aliases:
  - /dbms/volatile-table-usage/operations-lifecycle/
  - /dbms/volatile-table-usage/memory-lifecycle/
  - /dbms/volatile-table-usage/restart-data-loss/
  - /dbms/volatile-table-usage/memory-monitoring-cache-rebuild/
  - /dbms-9.0/volatile-table-usage/operations-lifecycle/
  - /dbms-9.0/volatile-table-usage/memory-lifecycle/
  - /dbms-9.0/volatile-table-usage/restart-data-loss/
  - /dbms-9.0/volatile-table-usage/memory-monitoring-cache-rebuild/
---

{{< dbms_since >}}

All devices disappear from the dashboard after a server restart. If history remains available,
refill the cache by reading the last value for each device. **Show the status as unknown while the cache is empty.**
Marking every device as stopped could trigger a false alarm.

{{< dbms-path "Restore service after restart" "Check definition" "Choose a cutoff" "Reload source data" "Check counts and samples" "Resume collection" >}}

<a id="operations-volatile-lifecycle"></a>
<a id="lifecycle-memory"></a>

## Data lifecycle {#data-lifecycle}

1. Create the table definition on initial installation. On a restarted server, check the existing definition first.
2. Load initial data from a persistent source if needed.
3. Start application queries and updates.
4. Write results that must be retained to persistent tables.
5. Data is lost when the server shuts down. Table definitions remain.

<a id="operations-volatile-session-scope"></a>

## Sharing across sessions {#sharing-across-sessions}

A VOLATILE table is shared across the server. Other sessions can read rows inserted by one session.
Closing a connection leaves the rows in place. If different plants reuse device IDs, include the
plant in the cache key.

<a id="operations-volatile-flush"></a>

## Separating temporary and persistent data {#separating-temporary-and-persistent-data}

Store only current state or intermediate results that can be rebuilt from source data in VOLATILE.
Store audit records, source events, and results that cannot be recreated in TAG, LOG, LOOKUP, or
TRANSACTION tables. Manage copy SQL as a separate job, including source and target columns,
duplicate handling, and execution frequency.

<a id="operations-volatile-restart"></a>
<a id="data-loss"></a>

## Restart procedure {#restart-procedure}

- Check whether the table exists. A restart preserves its definition, so recreation is usually unnecessary.
- If a persistent source exists, load only data for the defined reference point in time.
- Check the expected row count and latest timestamp.
- Resume collector and application writes after validation.
- If rebuilding fails, confirm that the service operates safely with an empty cache.

<figure class="dbms-figure">
<figcaption>Restore state for two devices after the server restarts</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="Restarting clears both cache rows. Reload the latest device state from the persistent source and check values and timestamps." viewBox="0 0 760 235" xmlns="http://www.w3.org/2000/svg">
<title>Restore state for two devices after the server restarts</title>
<text x="117" y="28" class="flow-label">Before restart</text>
<text x="381" y="28" class="flow-label">After restart</text>
<text x="647" y="28" class="flow-label">After verification</text>
<rect x="18" y="43" width="200" height="73" rx="8" fill="var(--mist)"/>
<text x="118" y="77.5">DEV-01 · 42.5</text>
<text x="118" y="97.5" class="flow-detail">DEV-02 · 0</text>
<rect x="275" y="43" width="210" height="73" rx="8" fill="var(--sand)"/>
<text x="380" y="77.5">0 cached rows</text>
<text x="380" y="97.5" class="flow-detail">Definition retained</text>
<rect x="542" y="43" width="200" height="73" rx="8" fill="var(--tint)"/>
<text x="642" y="77.5">2 cached rows</text>
<text x="642" y="97.5" class="flow-detail">Verify both values and times</text>
<path d="M218 79 H274 m-8 -6 8 6 -8 6" fill="none" stroke="var(--c)" stroke-width="2"/>
<path d="M485 79 H541 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<rect x="18" y="170" width="724" height="47" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="380" y="199">Persistent source · device IDs, timestamps, and readings</text>
<path d="M513 170 V81 m-6 8 6 -8 6 8" fill="none" stroke="var(--a)" stroke-width="2"/>
<text x="381" y="146" class="flow-label">Reload latest device readings</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>Before restart</strong><br>DEV-01 reads 42.5 and DEV-02 reads 0.</div>
<div><strong>After restart</strong><br>Definition only, 0 rows. Device state is unknown.</div>
<div><strong>After reloading the source</strong><br>Confirm the latest values 42.5 and 0 and check their timestamps.</div>
</div>
<p>Set up a separate process to reload the cache. Keep a valid zero reading distinct from a missing message or an empty cache.</p>
</figure>

### Check the initial load for two devices {#check-the-initial-load-for-two-devices}

As in the [query exercise](/dbms/tables/volatile/query-analysis/), the last value for `DEV-01`
is 42.5 and the last value for `DEV-02` is 0. Reload both rows after a server restart.

| Finding | Action |
|---|---|
| Table exists but has 0 rows | Check the initial load procedure that reads from the source |
| Only 1 row loaded | Check whether treating 0 as missing omitted `DEV-02` or both devices used the same key |
| 2 rows with outdated timestamps | Check whether an older record overwrote a newer one with the same key |
| The latest times and values for both rows match the source | Apply pending input in order after the initial load, then resume normal collection |

If devices keep sending data during recovery, decide where to buffer messages after the cutoff
and how to apply them afterward. To handle late arrivals, compare measurement times by device and
sequence numbers for readings with equal times.

<a id="operations-volatile-checklist"></a>

## Operations checklist {#operations-checklist}

- Keep initial load SQL in version control, together with creation SQL for the first deployment.
- Validate scripts in advance using the operational account and actual connection settings.
- Monitor row counts and memory limits.
- Check that data requiring retention is not stored only in VOLATILE.
- Verify the loading and validation sequence during restart drills.

## Check memory and rebuild the cache {#check-memory-and-rebuild-the-cache}

```sql
SELECT * FROM V$STORAGE_DC_VOLATILE_TABLE;
SELECT * FROM V$SYSMEM;
SELECT * FROM V$SESMEM;

SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME = 'VOLATILE_TABLESPACE_MEMORY_MAX_SIZE';
```

Check the view definition in the installed version. Compare device counts, values and memory use
before and after adding indexes. `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` is a [limit shared with LOOKUP](/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit).
Include the memory required during reload.
