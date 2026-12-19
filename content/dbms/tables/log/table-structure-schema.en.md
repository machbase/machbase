---
type: dbms
title: Design LOG message and search columns
weight: 20
toc: true
description: Separate the message from the event ID, device, severity, timestamp, and address. Check string lengths and port ranges.
nextstep: tables/log/create-alter-drop
aliases:
  - /dbms/log-table-usage/table-structure-schema/
  - /dbms-9.0/log-table-usage/table-structure-schema/
---

{{< dbms_since >}}

If you plan to count errors for a particular device, store `device` and `severity` in separate
columns so you can avoid extracting the device name from a long message each time. Keep the original
message too for detailed analysis.

| Question | Columns to store |
|---|---|
| Was the same event resent? | Source `event_id` and device identifier |
| When did it occur? | Keep `event_time` separate from [arrival time](/dbms/tables/log/arrival-time-model/) |
| Which device and severity? | Device name, severity, address and integer port |
| What was the exact error text? | Original `message` and a [KEYWORD index](/dbms/tables/log/text-search-keyword-index/) |

<a id="log-table-design"></a>
<a id="log-table-design-design-schema-log"></a>

<a id="column-layout-ref"></a>

## Column layout {#column-layout}

This independent exercise saves and checks one security event.

```sql
CREATE LOG TABLE ch7_schema (
    event_time DATETIME,
    event_id   VARCHAR(64),
    device     VARCHAR(32),
    severity   SHORT,
    src_ip     IPV4,
    dst_port   INTEGER,
    message    TEXT
);

INSERT INTO ch7_schema VALUES (
    TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    'evt-0001', 'FW-01', 3, '192.0.2.10', 65535,
    'connection blocked by policy'
);

SELECT event_id, device, severity, src_ip, dst_port, message
  FROM ch7_schema;
```

You should see one row for `evt-0001` with port `65535`. Here, `event_id` is a tracking value.
It imposes no key constraint to prevent duplicates.

Store the occurrence time recorded by the source in `event_time`. Do not redeclare the automatic `_arrival_time`
column in the DDL. Network delays and batch migrations naturally lead to different event and arrival times.

<a id="choose-data-types-ref"></a>

## Choose data types {#choose-data-types}

| Value | Type | What to check |
|---|---|---|
| Device name, short code, or event ID | `VARCHAR(n)` | LOG measures the declared length in bytes, from 1 through 32,767. |
| Long raw message | `TEXT` | Up to 64 MiB. Standard Edition supports sorting and grouping by the entire value. |
| Severity or short code | `SHORT` or `INTEGER` | Use consistent code meanings in collectors and queries |
| Port | `INTEGER` | `USHORT` reserves 65535 for NULL and cannot represent the full port range |
| Cumulative byte count | `LONG` | Check the expected maximum and reserved NULL value |
| Address | `IPV4` or `IPV6` | Distinguish address format from the need to retain the source string |

In LOG tables, both VARCHAR and TEXT support word search through KEYWORD indexes. Full-text search
alone is no reason to use TEXT for short codes.

String length is a common source of mistakes. `VARCHAR(100)` does not mean 100 Korean characters.
Check the byte length of UTF-8 samples and send oversized values through the actual ingestion path.
Verify whether excess length causes truncation or an error with the SDK or loading tool you will
use.

<a id="columns-for-sorting-and-aggregation-ref"></a>

<a id="columns-for-sorting-and-aggregation-ref-2"></a>

## Columns for sorting and aggregation {#columns-for-sorting-and-aggregation}

In this schema, `device` and `severity` are filters and grouping keys. Use `message` for the full
message text or a word search. Machbase 9.0 Standard Edition can sort the entire TEXT value with `ORDER BY message`
and group rows that have identical text with `GROUP BY message`. Consider whether you need to sort
the full text or just a device, error code or timestamp.

KEYWORD indexes search tokens without morphological analysis or relevance ranking. For word searches
and substring searches on the original text, see [Text search](/dbms/tables/log/text-search-keyword-index/).

<a id="schema-changes-and-ingestion-mappings-ref"></a>

## Schema changes and ingestion mappings {#schema-changes-and-ingestion-mappings}

LOG supports adding, dropping, and renaming columns, and limited attribute changes. This does not
mean that stored row values can be changed with UPDATE. DDL changes particularly affect Appenders
that send values by column position and CSV mappings. Coordinate schema changes with ingestion
program deployment.

Clean up the example table, then continue to [Column Changes](/dbms/tables/log/create-alter-drop/).

```sql
DROP TABLE ch7_schema;
```

If you are unsure which values to extract into columns, list the questions your queries must answer.
Expressing those questions in SQL makes the required columns clearer.

## Status and schedule columns {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

Store the capture instant as DATETIME and the local business day as DATE so a session zone change
preserves the business day.

[Type ranges and constraints](/dbms/sql/types/)
