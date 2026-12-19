---
type: dbms
title: Generate LOOKUP numbers with SEQUENCE and NEXTVAL
weight: 110
toc: true
description: Generate 1 and 2, insert 100 explicitly, and see why the next value is 101. Separate numbering from key enforcement.
nextstep: tables/lookup/json-column-query
aliases:
  - /dbms/lookup-table-usage/sequence-column/
  - /dbms-9.0/lookup-table-usage/sequence-column/
---

{{< dbms_since "v8.5.0" >}}

After issuing alarm numbers 1 and 2, you register number 100 from another system. The next `NEXTVAL(seq)`
is **101**. Gaps in the sequence alone cannot tell you whether an alarm is missing.

{{< dbms-path "Alarm numbers in this example" "NEXTVAL → 1" "NEXTVAL → 2" "Enter 100" "NEXTVAL → 101" >}}

Use `SEQUENCE` to request a number explicitly in an input expression. To generate a primary key
automatically by omitting it, see [AUTO_INCREMENT](/dbms/tables/lookup/create-alter-drop/#create-lookup-auto-increment).

<a id="design-column-lookup-sequence"></a>

## Define a LOOKUP SEQUENCE column {#define-a-lookup-sequence-column}

A SEQUENCE column generates insertion identifiers through `NEXTVAL`. Because LOOKUP
[requires a PRIMARY KEY](/dbms/tables/lookup/primary-key-policy/), decide whether the SEQUENCE column or another
column is the primary key. Do not interpret sequence order as event-time order.

## Why use a SEQUENCE column? {#why-use-a-sequence-column}

Use it to distinguish alarms or administrative history rows that share a timestamp. Because LOOKUP
keeps all rows in memory, this example is intended for small administrative histories. Consider LOG
for large event volumes accumulated over long periods.

## Declaring a SEQUENCE column {#declaring-a-sequence-column}

SEQUENCE can be specified on `LONG` or `INT64` columns. Set the starting value with the `SEQUENCE`
parameter in PROPERTY. This property is available only for LOOKUP tables.

```sql
CREATE LOOKUP TABLE ch9_sequence (
    seq       LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    sensor_id VARCHAR(40),
    alarm_type VARCHAR(20),
    occurred_at DATETIME,
    message   VARCHAR(200)
);
```

- With `SEQUENCE=1`, automatic numbering for seq starts at 1.
- The starting value must be an integer at least 1 and less than 4,294,967,295.
- Declaring the SEQUENCE column as PRIMARY KEY, as above, also guarantees uniqueness.

## Insert SEQUENCE values with NEXTVAL() {#insert-sequence-values-with-nextval}

The server maintains a separate next-number counter for every SEQUENCE column. `NEXTVAL()` obtains
this value for insertion without recomputing the table maximum each time.

```sql
-- Insert an automatically incremented value with NEXTVAL()
INSERT INTO ch9_sequence (seq, sensor_id, alarm_type, occurred_at, message)
VALUES (NEXTVAL(seq), 'TEMP-01', 'HIGH', NOW, 'High temperature');

INSERT INTO ch9_sequence (seq, sensor_id, alarm_type, occurred_at, message)
VALUES (NEXTVAL(seq), 'PRESS-02', 'LOW', NOW, 'Low pressure');

-- Query
SELECT * FROM ch9_sequence ORDER BY seq;
-- Sorted as seq=1, then seq=2
```

## Supply values directly as for a regular column {#supply-values-directly-as-for-a-regular-column}

You may also supply a value directly to a SEQUENCE column. When it exceeds the current counter,
the counter advances to `supplied value + 1`. A smaller value does not lower the counter.

```sql
-- Supply a value directly. NEXTVAL is optional.
INSERT INTO ch9_sequence (seq, sensor_id, alarm_type, occurred_at, message)
VALUES (100, 'FLOW-03', 'NORMAL', NOW, 'Back to normal');

-- The next NEXTVAL() call returns 101
INSERT INTO ch9_sequence (seq, sensor_id, alarm_type, occurred_at, message)
VALUES (NEXTVAL(seq), 'TEMP-01', 'NORMAL', NOW, 'Temperature normal');
-- seq = 101
```

## Usage patterns {#usage-patterns}

```sql
-- Query the latest N alarms
SELECT * FROM ch9_sequence ORDER BY seq DESC LIMIT 10;

-- Query alarms after a specified seq
SELECT * FROM ch9_sequence WHERE seq > 500 ORDER BY seq;

-- Acknowledge an alarm with a primary key UPDATE
UPDATE ch9_sequence SET alarm_type = 'ACKNOWLEDGED'
WHERE seq = 101;
```

The sample numbers are 1, 2, 100 and 101. Sorting in descending order puts 101 first. No row matches `seq > 500`.
Only number 101 changes to acknowledged.

Clean up the example table as follows.

```sql
DROP TABLE ch9_sequence;
```

## Considerations {#considerations}

- SEQUENCE columns support `LONG` and `INT64`.
- The starting value must be positive (`SEQUENCE=1` or higher) and less than 4,294,967,295.
- The server’s sequence counter only increases. A DELETE of the row with the largest seq value does not release its number for automatic reuse, so gaps can appear.
- Without PRIMARY KEY on the SEQUENCE column, duplicate values can be inserted directly without `NEXTVAL()`. Make it the PRIMARY KEY if uniqueness is required.

## Meaning of NEXTVAL {#meaning-of-nextval}

{{< dbms_since "v9.0.0" >}}

LOOKUP AUTO_INCREMENT shows the next number. Reading it does not reserve it. SEQUENCE has
IS_AUTO_INCREMENT set to 0. VOLATILE resets at restart and TRANSACTION can report NEXTVAL as 0 even
after inserts.

[Column properties](/dbms/reference/system-catalog/meta/#keys90)
