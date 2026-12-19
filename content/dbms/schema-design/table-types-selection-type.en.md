---
type: dbms
title: Choose a table type
weight: 10
toc: true
description: Compare storage options for histories, editable business records, and state that can be rebuilt after restart.
nextstep: schema-design/schema-objects-definition
aliases:
  - /dbms/data-modeling-table-design/table-types-selection-type/
  - /dbms-9.0/data-modeling-table-design/table-types-selection-type/
---

{{< dbms_since >}}

Before combining records from one motor, decide whether each input should **append a new row**
or **change an existing row**. You can narrow the choices further by identifying which values must
survive a restart and which operations must roll back together.

| Data | First table type to consider | Decision criteria |
|---|---|---|
| Motor temperatures, pipe thickness by position | [TAG](/dbms/tables/tag/) | Query by a recurring subject name and a time or distance range |
| Motor alarms, received packets | [LOG](/dbms/tables/log/) | Append a row per event and track arrival order |
| Parts inventory and shipment orders | [TRANSACTION](/dbms/tables/transaction/) | Check whether changes must be committed or rolled back together |
| Equipment ID and installation location | [LOOKUP](/dbms/tables/lookup/) | Check whether the reference data fits in memory |
| Current state for a dashboard | [VOLATILE](/dbms/tables/volatile/) | Check whether the source can rebuild it after restart |

[Decision flow](#selection-decision) · [Feature comparison](#comparison-tag-log-rdb-volatile-lookup)
· [Compare TRANSACTION and LOOKUP](#comparison-rdb-vs-lookup)

<a id="table-types-type"></a>

Here, persistence means data survives a normal server shutdown and restart. See also [Data model concepts](/dbms/concepts/concepts/#time-series).

## Describe the data before choosing a table {#describe-the-data-before-choosing-a-table}

Before naming a table, write a sentence describing the fact one row represents. Even for the same
equipment, a temperature reading, the current operating state and a maintenance job each have a
different row unit, key and update pattern.

| Design question | Equipment monitoring decision |
|---|---|
| What does one row represent? | Distinguish a single sensor reading from a device’s current state |
| Which keys are used for lookups? | Sensor name and event time, equipment ID, or maintenance job number |
| How do values change? | Append history, correct errors, or overwrite current rows |
| Must changes commit together? | Decide whether to register a maintenance job and adjust parts inventory in one transaction. |
| How long should data be kept? | Retention for raw and aggregated data, ability to rebuild after restart |
| How large is the dataset? | Tag count, rows per second, row size and memory used by reference data and indexes |

For example, consider TAG for temperature history, LOG for alarm events and LOOKUP for an equipment
code table. For a stock change that must commit with a work record, consider TRANSACTION in Standard
Edition. If you can rebuild a current-state cache from the source, keep it in VOLATILE. Decide
what each row means and how to recover it before combining different roles in one table.

<a id="selection-decision"></a>

## Table type selection guide {#table-type-selection-guide}

Use the following flow to narrow your options, then check the comparison table for DML, transaction
support, memory use and edition availability. Even for reference data, consider TRANSACTION if
several changes must share a transaction, since LOOKUP cannot group them that way.

### Decision flow {#decision-flow}

<figure class="dbms-figure">
<figcaption>Choose a table by how each input changes the rows</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="Consider TAG for measurements, LOG for events, TRANSACTION for coordinated updates, LOOKUP for reference data, and VOLATILE for state you can rebuild." viewBox="0 0 760 310" xmlns="http://www.w3.org/2000/svg">
<title>Choose a table by how each input changes the rows</title>
<text x="113" y="29" class="flow-label">Goal</text>
<text x="386" y="29" class="flow-label">Row behavior</text>
<text x="654" y="29" class="flow-label">First choice</text>
<path d="M205 88 H244 V65 H281 m-8 -6 8 6 -8 6 M244 88 V118 H281 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<path d="M205 218 H244 V166 H281 m-8 -6 8 6 -8 6 M244 218 H281 m-8 -6 8 6 -8 6 M244 218 V270 H281 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="18" y="56" width="187" height="69" rx="8" fill="var(--tint)"/>
<text x="111.5" y="88.5">Keep history</text>
<text x="111.5" y="108.5" class="flow-detail">Append on each input</text>
<rect x="18" y="183" width="187" height="69" rx="8" fill="var(--mist)"/>
<text x="111.5" y="215.5">Current state</text>
<text x="111.5" y="235.5" class="flow-detail">Change an existing row</text>
<rect x="282" y="45" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="70">Time or distance</text>
<path d="M490 65 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<rect x="562" y="45" width="180" height="40" rx="8" fill="var(--tint)"/>
<text x="652" y="70">TAG</text>
<rect x="282" y="98" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="123">Alarms or reconnects</text>
<path d="M490 118 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<rect x="562" y="98" width="180" height="40" rx="8" fill="var(--tint)"/>
<text x="652" y="123">LOG</text>
<rect x="282" y="146" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="171">Commit as one unit</text>
<path d="M490 166 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="562" y="146" width="180" height="40" rx="8" fill="var(--mist)"/>
<text x="652" y="171">TRANSACTION</text>
<rect x="282" y="198" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="223">Reference data</text>
<path d="M490 218 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="562" y="198" width="180" height="40" rx="8" fill="var(--mist)"/>
<text x="652" y="223">LOOKUP</text>
<rect x="282" y="250" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="275">Rebuildable state</text>
<path d="M490 270 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="562" y="250" width="180" height="40" rx="8" fill="var(--mist)"/>
<text x="652" y="275">VOLATILE</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>Keep history</strong><br>TAG for repeated measurements, LOG for alarms and events</div>
<div><strong>Changes committed or undone together</strong><br>TRANSACTION in Standard Edition</div>
<div><strong>Frequently used current data</strong><br>LOOKUP for reference data that survives a restart, VOLATILE for state you can reload</div>
</div>
<p>One machine can use more than one table type. For example, keep readings in TAG and display only the current state from VOLATILE.</p>
</figure>

<details><summary>Expand the decision steps</summary>

```text
Is each row a sensor or device measurement?
  ├── YES → Time axis?      YES → TAG TABLE (BASETIME)
  │         Distance axis?  YES → TAG TABLE (BASEDISTANCE)
  └── NO  ↓

Is it an event, a log, or a packet that you only append?
  ├── YES → LOG TABLE
  └── NO  ↓

Is it a code or reference record that you read and update often?
  ├── YES → LOOKUP TABLE
  └── NO  ↓

Is it in-memory state or a cache that can be discarded on restart?
  ├── YES → VOLATILE TABLE
  └── NO  ↓

Relational business records needing UPDATE, DELETE, SELECT, and INSERT
  └── TRANSACTION TABLE
```

</details>

### Key criteria {#key-criteria}

| Question | Type |
|------|------|
| Time- or distance-based measurements? | TAG |
| Append raw events and remove only older ranges? | LOG |
| Reference data requiring a PRIMARY KEY and repeated reads/updates? | LOOKUP |
| Can the data be lost on server restart? | VOLATILE |
| General relational work (INSERT/UPDATE/DELETE/SELECT)? | TRANSACTION |

### When you need both reads and updates {#when-you-need-both-reads-and-updates}

Keep the device’s **raw history** in TAG and its latest state in VOLATILE so the dashboard can
retrieve one row at a time. These are separate writes. If the cache update fails after the source
write, decide which timestamp to reread and how to compare it with the cached value. The [current-state cache exercise](/dbms/schema-design/patterns-modeling/#state-cache-status-modeling)
distinguishes the two steps.

### Considerations {#considerations}

- Using a unique tag name for every event causes continuing growth in tags and metadata.
  Consider LOG for events without recurring measurement targets.
- LOG rows cannot be updated. General DELETE predicates to remove an individual business key are unsupported as well. See [Manage LOG retention](/dbms/tables/log/operations-lifecycle/) for the scope of `BEFORE`, `OLDEST`, `EXCEPT` and full deletion.
- TRANSACTION is available in Standard Edition. For reference tables in Cluster Edition, check LOOKUP’s memory limit and transaction participation first. LOOKUP alone cannot meet a requirement to roll back multiple statements together.
- VOLATILE data is lost on server restart.

<a id="comparison-tag-log-rdb-volatile-lookup"></a>

## Type comparison {#type-comparison}

### Feature comparison {#feature-comparison}

| Item | TAG | LOG | TRANSACTION | VOLATILE | LOOKUP |
|------|-----|-----|-----|----------|--------|
| DDL | `CREATE TAG TABLE` | `CREATE LOG TABLE` | `CREATE TABLE` / `CREATE TRANSACTION TABLE` / `CREATE TXN TABLE` | `CREATE VOLATILE TABLE` | `CREATE LOOKUP TABLE` |
| Main use | Sensors and measurements | Events and logs | Relational business data | Temporary aggregates | Codes and reference data |
| INSERT | O | O | O | O | O |
| UPDATE | Requires tag and BASETIME conditions in Standard Edition | X | General predicate | Primary key equality | WHERE required, primary key cannot be updated |
| DELETE | O (BEFORE, predicate or all rows) | O (BEFORE, OLDEST, EXCEPT or all rows) | O | O (PK equality or all rows) | O (general predicate or all rows) |
| PRIMARY KEY | Required | X | Optional | Optional | Required |
| BASETIME | Required (time axis) | X | X | X | X |
| _arrival_time | X | Added automatically | X | X | X |
| Indexes | Access by tag and axis, supported secondary indexes | BITMAP/KEYWORD/LSM | BTREE PK + secondary indexes | Key and secondary indexes | Key and secondary indexes |
| Persistence | O | O | O | X (memory only) | O |
| Cluster Edition | O | O | X | O | O |

Append API support depends on the SDK and ingestion path as well as the table type. Check
your driver/table combination in the
[SDK Append Matrix](/dbms/connect/sdk-support-scope/#append-table-type-matrix).

### Storage characteristics {#storage-characteristics}

| Item | TAG | LOG | TRANSACTION | VOLATILE | LOOKUP |
|------|-----|-----|-----|----------|--------|
| Storage | Columnar | Columnar | Row-oriented (relational) | In memory | Persistent storage + all rows resident in memory |
| Capacity criteria | Tag count, raw data, ROLLUP and retention period | Raw data, search indexes and retention period | Rows, indexes, transaction load | Memory for all rows and indexes | Memory for all rows and indexes and time to reload after restart |

No fixed row count defines a small in-memory dataset. Measure actual memory use including row width,
variable-length values and secondary indexes. For disk-based tables, test representative ingestion
and queries together. Compression ratios and hardware specifications alone cannot establish expected
throughput.

### TRANSACTION table restrictions {#transaction-table-restrictions}

{{< dbms_since "v8.7.0" >}}

Define at least one column in Standard Edition. Check the [supported operations](/dbms/reference/support-scope-constraints/rdb/)
for transaction and index requirements. Because the commit behavior of `TRUNCATE` changed in 9.0,
first compare [deletion and rollback](/dbms/schema-design/alter-data-mutation-policy/#policy-truncate).

<a id="comparison-rdb-vs-lookup"></a>

## Compare TRANSACTION with LOOKUP {#compare-transaction-with-lookup}

TRANSACTION and LOOKUP both store relational data, but differ in target scale and features.

### Comparison {#comparison}

| Item | TRANSACTION table | LOOKUP table |
|------|-----------|--------------|
| DDL | `CREATE TRANSACTION TABLE` | `CREATE LOOKUP TABLE` |
| PRIMARY KEY | Optional | Required |
| INSERT | O | O |
| UPDATE (with WHERE) | O | O |
| UPDATE (without WHERE) | O (all rows) | X |
| DELETE | O | O |
| Explicit transactions | Control multiple statements with COMMIT/ROLLBACK | Does not participate. Each statement makes its own changes. |
| Indexes | BTREE PK + secondary indexes | In-memory key and secondary indexes |
| Data scale | Validate disk capacity and transaction load | Validate reference-data read/update load |
| JOIN target | O | O |
| Cluster Edition | X | O |

### Selection criteria {#selection-criteria}

**When to choose TRANSACTION**
- Data requiring explicit transactions and relational DML
- General relational workloads requiring UPDATE, DELETE, INSERT, and SELECT
- Queries on varied column combinations without a PRIMARY KEY
- Standard Edition environments

**When to choose LOOKUP**
- Code tables and reference data
- PRIMARY KEY lookups and single-row UPDATE/DELETE
- Use in Cluster Edition
- Real-time reference-data updates

### Example {#example}

The country code example changes one name in a reference table. Order history requires rules for
changing amounts and quantities together. Run one statement at a time in a dedicated Standard Edition
database where `country_code` and `order_history` are unused.

```sql
-- LOOKUP country codes with PK lookups and conditional UPDATE
CREATE LOOKUP TABLE country_code (
    code   VARCHAR(4)   PRIMARY KEY,
    name   VARCHAR(64)
);
INSERT INTO country_code VALUES ('KR', 'Republic of Korea');
UPDATE country_code SET name = 'Korea' WHERE code = 'KR';
SELECT code, name FROM country_code WHERE code = 'KR';

-- TRANSACTION for large order histories with general UPDATE/DELETE
CREATE TRANSACTION TABLE order_history (
    order_id  LONG PRIMARY KEY,
    item_id   INTEGER,
    qty       INTEGER,
    amount    DECIMAL(18,2)
);
INSERT INTO order_history VALUES (12345, 501, 1, 12000.00);
UPDATE order_history SET qty = 10 WHERE order_id = 12345;
SELECT order_id, qty, amount FROM order_history WHERE order_id = 12345;
DELETE FROM order_history WHERE order_id = 12345;
SELECT COUNT(*) FROM order_history WHERE order_id = 12345;
```

| Query order | Expected result |
|---|---|
| After updating the country code entry | `KR`, `Korea` |
| After updating the order quantity | Order 12345, quantity 10, amount 12000.00 |
| After deleting the order | 0 matching orders |

If table creation fails, stop before the subsequent inserts or deletions. An existing table may
have the same name but different columns. Check the changes to quantity as well as the final count of 0.

In this example, changing the quantity does not automatically recalculate `amount`. In a real ordering
model, define the relationship among unit price, quantity and total, and specify which columns
change together. After the exercise, use `DROP TABLE` to remove only the tables created in this example.

## Distinguish status and time {#distinguish-status-and-time}

{{< dbms_since "v9.0.0" >}}

Use BOOLEAN for operating status, DATE for production day and TIME for a recurring start time. Store
a local appointment in TIMESTAMP WITHOUT TIME ZONE and a sensor observation instant in DATETIME.

[Type ranges and constraints](/dbms/sql/types/)
