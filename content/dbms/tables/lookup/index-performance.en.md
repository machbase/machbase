---
type: dbms
title: Choose LOOKUP primary and secondary indexes
weight: 60
toc: true
description: Find the same device by ID and location and compare the in-memory primary and secondary indexes.
nextstep: tables/lookup/operations-lifecycle
aliases:
  - /dbms/lookup-table-usage/index-performance/
  - /dbms-9.0/lookup-table-usage/index-performance/
---

{{< dbms_since >}}

Looking up `DEV-01` by ID and finding equipment in Seoul return the same result in this sample.
The primary key identifies one device, but more devices can be added in Seoul. Check how often
you search by location and how many rows match before adding a secondary index.

An additional index uses memory alongside all table rows. Before adding it, check the [shared memory limit](/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit)
and the amount of data to restore at restart.

<a id="index-tuning-lookup-volatile"></a>
<a id="original-85-lookup-indexes"></a>
<a id="index-strategy-lookup"></a>

## Tune LOOKUP indexes {#tune-lookup-indexes}

LOOKUP creates a red-black tree index for the PRIMARY KEY automatically. All rows and indexes reside
in memory while SQL queries run. You can add secondary red-black trees to non-PK columns as needed.

### LOOKUP table indexes {#lookup-table-indexes}

#### Automatic red-black tree index on the PK {#automatic-red-black-tree-index-on-the-pk}

Each entry in a LOOKUP table’s automatic PRIMARY KEY index points to the in-memory row holding
every column for that key. This red-black tree serves repeated key lookups on small reference datasets
while the data also persists on disk.

```sql
CREATE LOOKUP TABLE ch9_index_device (
    device_id   VARCHAR(64) PRIMARY KEY,  -- Red-black tree created automatically
    device_name VARCHAR(128),
    location    VARCHAR(256),
    category    VARCHAR(32)
);

INSERT INTO ch9_index_device VALUES ('DEV-01', 'Boiler', 'Seoul', 'temperature');
INSERT INTO ch9_index_device VALUES ('DEV-02', 'Pump',   'Busan', 'pressure');
```

```sql
-- PK lookup using the red-black tree index
SELECT device_id, device_name, location FROM ch9_index_device
 WHERE device_id = 'DEV-01';
```

The query returns one row. The join with the event log also uses the primary key (PK) on the LOOKUP side.

```sql
CREATE LOG TABLE ch9_index_event (device_id VARCHAR(64), level SHORT);
INSERT INTO ch9_index_event VALUES ('DEV-01', 3);
INSERT INTO ch9_index_event VALUES ('DEV-02', 1);
EXEC TABLE_FLUSH(ch9_index_event);

SELECT e.device_id, e.level, d.location
  FROM ch9_index_event e, ch9_index_device d
 WHERE e.device_id = d.device_id
 ORDER BY e.device_id;
```

`DEV-01` appears with severity 3 and `Seoul`. `DEV-02` appears with severity 1 and `Busan`. For
real event history, limit the time range on the LOG side to narrow the scan.

#### Secondary indexes on non-PK columns {#secondary-indexes-on-non-pk-columns}

Red-black secondary indexes can also be created on non-PK columns. Filtering on a column without a
secondary index sequentially scans the entire table.

```sql
-- Add a secondary index to a frequently filtered non-PK column
CREATE INDEX ch9_index_device_location ON ch9_index_device(location);

SELECT device_id FROM ch9_index_device WHERE location = 'Seoul';

-- An unindexed column may require a full scan
SELECT device_id FROM ch9_index_device WHERE category = 'temperature';
```

Both queries return DEV-01. The results match but access paths differ, so compare them with
execution plans on production-scale data.

Secondary indexes speed up queries but increase update cost and memory usage. Create them only on
frequently used predicate columns.

#### LOOKUP usage guidelines {#lookup-usage-guidelines}

Lookup cost for primary key and red-black secondary indexes grows with tree size. Unindexed
predicates scan all memory-resident rows. Do not define capacity limits from row count alone.
Measure actual row sizes, variable-length values, index counts, and query/update ratios under the
same workload. Also check startup time, because startup reads all persistent data to build memory
rows and indexes.

| Usage pattern | Suitability |
|----------|-------|
| Look up devices by primary key (PK) | Suitable using the PK |
| Search lists by non-PK columns | Suitable with secondary indexes |
| Small reference code tables | Suitable |
| Large reference datasets that do not all fit in server memory | Consider a TRANSACTION table |
| Reference data requiring relational transactions | Consider a TRANSACTION table |

### How LOOKUP differs from VOLATILE {#how-lookup-differs-from-volatile}

VOLATILE is a separate table type whose data is lost on restart. For its index design, see
[VOLATILE Indexes and Performance](/dbms/tables/volatile/index-performance/).

### Large reference datasets {#large-reference-datasets}

Consider alternatives in the following scenario because of LOOKUP table size and secondary-index
update costs.

**Example** · Filter equipment reference data by multiple columns and keep the change history.

```sql
-- Another option is a LOG table with LSM/BITMAP indexes.
CREATE LOG TABLE ch9_index_device_hist (
    device_id   VARCHAR(64),
    device_name VARCHAR(128),
    location    VARCHAR(256),
    category    VARCHAR(32),
    updated_at  DATETIME
);

-- Indexes can be created on non-PK columns
CREATE INDEX ch9_index_hist_location ON ch9_index_device_hist (location);
CREATE INDEX ch9_index_hist_category ON ch9_index_device_hist (category) INDEX_TYPE BITMAP;
```

LOG records each change as an additional row. Plan how to represent updates to reference data in
that history.

Clean up the example objects as follows.

```sql
DROP TABLE ch9_index_device_hist;
DROP INDEX ch9_index_device_location;
DROP TABLE ch9_index_event;
DROP TABLE ch9_index_device;
```

### Key points {#key-points}

- The PRIMARY KEY index is created automatically.
- Create secondary indexes only for repeated non-PK predicates.
- Measure memory for rows, variable-length values, and indexes, together with startup time and update load.
