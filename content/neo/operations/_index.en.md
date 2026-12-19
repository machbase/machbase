---
title: "Check ingestion and prepare for deployment"
type: docs
weight: 500
linkTitle: "Operations"
toc: true
---

If collection appears to stop, inspect the latest row and timestamp units.
Compare counts with a known sample to separate ingestion problems from display settings.

{{< sector-links "verify" >}}

## When readings stop {#triage}

Check server health separately from sensor activity. Query the [pump table](/neo/storage/) to compare first and last measurement times by tag.

```sql
SELECT NAME, COUNT(*) AS N, MIN(TIME) AS FIRST_AT, MAX(TIME) AS LAST_AT
FROM EDGE_PUMP GROUP BY NAME ORDER BY NAME;
```

`PUMP_07` has eight samples spanning seven seconds. The fixed exercise dataset does not advance.
For a live sensor, compare its expected interval with its latest **measurement** time. Check for clock drift and replayed historical records.

| Symptom | Check in order |
|---|---|
| Cannot connect | [Server status](/neo/getting-started/start-stop/) → [bind address and ports](/neo/operations/address-ports/) |
| Writes fail | [Tokens and certificates](/neo/security/) → [JSON field order](/neo/api-http/write/#json) or [MQTT topic](/neo/api-mqtt/write/) |
| New rows but empty chart | [Time unit](/neo/options/timeformat/) → [time zone](/neo/options/tz/) → panel range |
| Missing check records only | [Timer status](/neo/timer/) → TQL path → destination LOG table |
| Server-wide issue | [Metrics](/neo/operations/metrics/) → [DBMS diagnostics](/dbms/operations/admin/diagnosis-observability/) |

## Before deployment {#prepare}

Record and back up configuration files, TQL, JSH and dashboard files separately.
Review [database backup and recovery](/dbms/operations/admin/backup-restore-mount/) and compare row counts and latest timestamps in a recovery test.
Check the service account and file permissions on [Linux](/neo/operations/service-linux/) or [Windows](/neo/operations/service-windows/).

### In this chapter

{{< children_toc />}}
