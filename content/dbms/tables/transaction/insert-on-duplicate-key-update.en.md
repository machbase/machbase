---
type: dbms
title: Handle duplicate TRANSACTION keys and retries
weight: 130
toc: true
description: Identify the row updated by a primary key or UNIQUE INDEX conflict and check how resending an event affects it.
nextstep: tables/transaction/transaction
aliases:
  - /dbms/rdb-table-usage/insert-on-duplicate-key-update/
  - /dbms-9.0/rdb-table-usage/insert-on-duplicate-key-update/
---

{{< dbms_since "v8.7.0" >}}

A device sends the same alarm packet twice. Setting the state to `ALARM` leaves the same state
after the second request. Incrementing the alarm count by 1 counts the event twice. When choosing
a key, also decide **which values may change on a retry**.

| Input case | Expected behavior |
|---|---|
| New key | Insert a row |
| Conflict with the same primary key or a regular UNIQUE index | Update the existing row according to the specified rules |
| Receive an already processed event again | Check the counter and latest time separately in [Handle retransmissions](#retransmission-and-current-state-ref) |

Each exercise prepares its own tables. Run SQL for expected errors separately from the normal steps.
Compare the supported syntax with [duplicate key handling in VOLATILE](/dbms/tables/volatile/).

## Supported syntax {#supported-syntax}

TRANSACTION supports the `INSERT ... VALUES ...` UPSERT form.

```text
INSERT INTO table_name VALUES (...)
    ON DUPLICATE KEY UPDATE;

INSERT INTO table_name VALUES (...)
    ON DUPLICATE KEY UPDATE SET column_name = expression [, ...];

INSERT INTO table_name(column_name, ...)
VALUES (...)
    ON DUPLICATE KEY UPDATE;

INSERT INTO table_name(column_name, ...)
VALUES (...)
    ON DUPLICATE KEY UPDATE SET column_name = expression [, ...];
```

The following keys qualify for conflict detection.

- TRANSACTION PRIMARY KEY
- TRANSACTION UNIQUE INDEX
- TRANSACTION composite UNIQUE INDEX

## Basic behavior {#basic-behavior}

Without a duplicate, a new row is added as in ordinary INSERT.

```sql
CREATE TRANSACTION TABLE ch8_up_device_state (
    device_id INTEGER PRIMARY KEY,
    status VARCHAR(16),
    alarm_count INTEGER,
    updated_at DATETIME
);

INSERT INTO ch8_up_device_state
VALUES (1, 'NORMAL', 0, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
    ON DUPLICATE KEY UPDATE SET
        status = 'NORMAL',
        updated_at = TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

A duplicate PRIMARY KEY updates the existing row.

```sql
INSERT INTO ch8_up_device_state
VALUES (1, 'ALARM', 1, TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'))
    ON DUPLICATE KEY UPDATE SET
        status = 'ALARM',
        alarm_count = alarm_count + 1,
        updated_at = TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS');
```

The `SET` clause cannot change the PRIMARY KEY. Its right-hand expression uses the conflicting
existing row, so `alarm_count = alarm_count + 1` adds 1 to that row’s alarm_count. The value supplied
for insertion has no effect on this calculation.

```sql
SELECT device_id, status, alarm_count, updated_at
FROM ch8_up_device_state
WHERE device_id = 1;
```

The expected result has the following form.

```text
DEVICE_ID  STATUS  ALARM_COUNT  UPDATED_AT
---------  ------  -----------  -----------------------------
1          ALARM   1            2026-07-10 09:05:00 000:000:000
```

The `SET` clause after `ON DUPLICATE KEY UPDATE` is optional.

```sql
CREATE TRANSACTION TABLE ch8_up_asset_cache (
    asset_id INTEGER PRIMARY KEY,
    asset_name VARCHAR(80),
    location VARCHAR(80),
    keep_value INTEGER
);

INSERT INTO ch8_up_asset_cache VALUES (1, 'compressor-a', 'plant-1', 100);

INSERT INTO ch8_up_asset_cache(asset_id, asset_name, location)
VALUES (1, 'compressor-a-renamed', 'plant-2')
    ON DUPLICATE KEY UPDATE;
```

Without a `SET` clause, only the non-PRIMARY KEY columns in the INSERT target list update the existing
row. In this example `asset_name` and `location` change. The omitted `keep_value` keeps its original value.

```sql
SELECT asset_id, asset_name, location, keep_value
FROM ch8_up_asset_cache
ORDER BY asset_id;
```

The expected result has the following form.

```text
ASSET_ID  ASSET_NAME            LOCATION  KEEP_VALUE
--------  --------------------  --------  ----------
1         compressor-a-renamed  plant-2   100
```

In a table with only PRIMARY KEY columns, a duplicate upsert without `SET` leaves the row unchanged
because no column is eligible for update.

## UNIQUE INDEX duplicate handling {#unique-index-duplicate-handling}

Both PRIMARY KEY and UNIQUE INDEX conflicts can trigger an update.

```sql
CREATE TRANSACTION TABLE ch8_up_account_profile (
    id INTEGER PRIMARY KEY,
    email VARCHAR(120),
    display_name VARCHAR(80),
    login_count INTEGER
);

CREATE UNIQUE INDEX ch8_up_uidx_account_profile_email
ON ch8_up_account_profile(email);

INSERT INTO ch8_up_account_profile
VALUES (1, 'ops@example.com', 'ops-user', 1);

INSERT INTO ch8_up_account_profile
VALUES (2, 'ops@example.com', 'ops-renamed', 1)
    ON DUPLICATE KEY UPDATE SET
        display_name = 'ops-renamed',
        login_count = login_count + 1;

SELECT id, email, display_name, login_count
FROM ch8_up_account_profile
ORDER BY id;
```

The UNIQUE INDEX on `email` finds a duplicate. The UPDATE affects `id = 1`. The attempted INSERT
of `id = 2` adds no new row.

A composite UNIQUE INDEX treats the entire matching key combination as a duplicate.

```sql
CREATE TRANSACTION TABLE ch8_up_daily_device_summary (
    id INTEGER PRIMARY KEY,
    device_id INTEGER,
    summary_day VARCHAR(10),
    event_count INTEGER,
    last_status VARCHAR(16)
);

CREATE UNIQUE INDEX ch8_up_uidx_daily_device_summary
ON ch8_up_daily_device_summary(device_id, summary_day);

INSERT INTO ch8_up_daily_device_summary
VALUES (1, 101, '2026-07-10', 3, 'NORMAL');

INSERT INTO ch8_up_daily_device_summary
VALUES (2, 101, '2026-07-10', 1, 'ALARM')
    ON DUPLICATE KEY UPDATE SET
        event_count = event_count + 1,
        last_status = 'ALARM';

INSERT INTO ch8_up_daily_device_summary
VALUES (3, 101, '2026-07-11', 1, 'NORMAL')
    ON DUPLICATE KEY UPDATE SET
        event_count = event_count + 1;
```

The first upsert runs UPDATE on the row with `(device_id, summary_day) = (101, '2026-07-10')`.
The second uses a different date and runs INSERT to add a row.

Rows with a NULL in the UNIQUE KEY do not conflict with each other. Each input below creates a
new row without overwriting the other.

```sql
INSERT INTO ch8_up_daily_device_summary VALUES (4, NULL, '2026-07-10', 1, 'NORMAL')
    ON DUPLICATE KEY UPDATE;
INSERT INTO ch8_up_daily_device_summary VALUES (5, NULL, '2026-07-10', 2, 'ALARM')
    ON DUPLICATE KEY UPDATE;
SELECT id, device_id, summary_day, event_count
  FROM ch8_up_daily_device_summary ORDER BY id;
```

Result IDs are 1, 3, 4, and 5, with event_count values 4, 1, 1, and 2, respectively. Required
business keys need NOT NULL on their component columns as well as a UNIQUE INDEX.

## Usage examples {#usage-examples}

TAG can continuously store time-ordered measurements while TRANSACTION maintains only the latest
state per device.

```sql
CREATE TRANSACTION TABLE ch8_up_latest_device_status (
    device_name VARCHAR(80) PRIMARY KEY,
    last_value DOUBLE,
    last_state VARCHAR(16),
    event_count LONG,
    updated_at DATETIME
);

INSERT INTO ch8_up_latest_device_status
VALUES ('compressor-a', 72.5, 'NORMAL', 1, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
    ON DUPLICATE KEY UPDATE SET
        last_value = 72.5,
        last_state = 'NORMAL',
        event_count = event_count + 1,
        updated_at = TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS');

INSERT INTO ch8_up_latest_device_status
VALUES ('compressor-a', 91.2, 'ALARM', 1, TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'))
    ON DUPLICATE KEY UPDATE SET
        last_value = 91.2,
        last_state = 'ALARM',
        event_count = event_count + 1,
        updated_at = TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS');
```

Use this pattern when dashboards need fast access only to current state.

When an external system repeatedly sends reference data with the same business key, UPSERT can use
its UNIQUE INDEX.

```sql
CREATE TRANSACTION TABLE ch8_up_customer_device (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    external_device_id VARCHAR(64),
    device_name VARCHAR(80),
    owner_name VARCHAR(80),
    enabled INTEGER
);

CREATE UNIQUE INDEX ch8_up_uidx_customer_device_external_id
ON ch8_up_customer_device(external_device_id);

INSERT INTO ch8_up_customer_device(external_device_id, device_name, owner_name, enabled)
VALUES ('ERP-DEV-10001', 'compressor-a', 'line-1', 1)
    ON DUPLICATE KEY UPDATE SET
        device_name = 'compressor-a',
        owner_name = 'line-1',
        enabled = 1;

INSERT INTO ch8_up_customer_device(external_device_id, device_name, owner_name, enabled)
VALUES ('ERP-DEV-10001', 'compressor-a-renamed', 'line-2', 1)
    ON DUPLICATE KEY UPDATE SET
        device_name = 'compressor-a-renamed',
        owner_name = 'line-2',
        enabled = 1;
```

The first INSERT creates a row. The second INSERT conflicts with the UNIQUE INDEX on `external_device_id`
and triggers an UPDATE of the existing row. Its internal `id` stays the same.

Use an upsert without `SET` to copy the source column values directly into a cache of current values.

```sql
CREATE TRANSACTION TABLE ch8_up_tag_alias_cache (
    alias_name VARCHAR(80) PRIMARY KEY,
    tag_name VARCHAR(80),
    unit VARCHAR(16),
    description VARCHAR(160),
    manually_checked INTEGER
);

INSERT INTO ch8_up_tag_alias_cache
VALUES ('compressor-a-temp', 'comp_a.temp', 'celsius', 'main compressor temp', 1);

INSERT INTO ch8_up_tag_alias_cache(alias_name, tag_name, unit, description)
VALUES ('compressor-a-temp', 'comp_a.temperature', 'celsius', 'renamed tag')
    ON DUPLICATE KEY UPDATE;
```

This statement updates only `tag_name`, `unit` and `description`. The omitted `manually_checked`
keeps its previous value.

An aggregate table can accumulate occurrence counts by key.

```sql
CREATE TRANSACTION TABLE ch8_up_alarm_counter (
    alarm_code VARCHAR(32) PRIMARY KEY,
    first_seen DATETIME,
    last_seen DATETIME,
    hit_count LONG
);

INSERT INTO ch8_up_alarm_counter
VALUES (
    'OVER_TEMP',
    TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    1
)
ON DUPLICATE KEY UPDATE SET
    last_seen = TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    hit_count = hit_count + 1;

INSERT INTO ch8_up_alarm_counter
VALUES (
    'OVER_TEMP',
    TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'),
    TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'),
    1
)
ON DUPLICATE KEY UPDATE SET
    last_seen = TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'),
    hit_count = hit_count + 1;
```

`hit_count = hit_count + 1` is evaluated against the existing row, making it suitable for cumulative
counters.

JSON columns can also be update targets.

```sql
CREATE TRANSACTION TABLE ch8_up_device_json_state (
    device_id INTEGER PRIMARY KEY,
    state JSON,
    updated_at DATETIME
);

INSERT INTO ch8_up_device_json_state
VALUES (
    1,
    '{"status":"NORMAL","score":10}',
    TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS')
)
ON DUPLICATE KEY UPDATE SET
    state = '{"status":"NORMAL","score":10}',
    updated_at = TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS');

INSERT INTO ch8_up_device_json_state
VALUES (
    1,
    '{"status":"ALARM","score":90}',
    TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS')
)
ON DUPLICATE KEY UPDATE SET
    state = '{"status":"ALARM","score":90}',
    updated_at = TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS');

SELECT JSON_EXTRACT_STRING(state, '$.status') AS status,
       JSON_EXTRACT_INTEGER(state, '$.score') AS score
FROM ch8_up_device_json_state
WHERE device_id = 1;
```

The conflict check excludes JSON path UNIQUE INDEX keys. Violating such a key raises a uniqueness
error without invoking the UPSERT update path.

## Transactions and privileges {#transactions-and-privileges}

COMMIT and ROLLBACK apply to a TRANSACTION upsert in the same way as to a regular INSERT or UPDATE.

```sql
CREATE TRANSACTION TABLE ch8_up_tx_device_state (
    id INTEGER PRIMARY KEY,
    status VARCHAR(16),
    count_value INTEGER
);

INSERT INTO ch8_up_tx_device_state VALUES (1, 'NORMAL', 10);

BEGIN;

INSERT INTO ch8_up_tx_device_state VALUES (2, 'NORMAL', 1)
    ON DUPLICATE KEY UPDATE SET count_value = count_value + 1;

INSERT INTO ch8_up_tx_device_state VALUES (1, 'ALARM', 1)
    ON DUPLICATE KEY UPDATE SET
        status = 'ALARM',
        count_value = count_value + 1;

ROLLBACK;

SELECT id, status, count_value
FROM ch8_up_tx_device_state
ORDER BY id;
```

In this example, ROLLBACK undoes both the insert and the update.

If a duplicate-update statement fails with an ordinary constraint violation, earlier successful
changes can remain in the explicit transaction. After checking the error, the application must
decide whether to continue or cancel business changes with ROLLBACK.

An upsert on a TRANSACTION table requires both `INSERT` and `UPDATE` privileges. Grant both even
if the statement ends up inserting a new row because it also contains an update path.

The following shows only the privilege syntax. Apply it as a separate administrative operation using
the actual owner, table, and existing application account.

```text
GRANT INSERT ON owner.table_name TO app_user;
GRANT UPDATE ON owner.table_name TO app_user;
```

`SELECT` permission is unnecessary for the TRANSACTION upsert itself. If the application checks
the result by running a separate `SELECT`, grant `SELECT` for that query.

<a id="supported-types-and-constraints-ref"></a>

## Supported types and constraints {#supported-types-and-constraints}

Columns in the `SET` clause support the same documented types as an ordinary TRANSACTION `UPDATE`.

| Category | Types |
| --- | --- |
| Integer | `SHORT`, `INT16`, `USHORT`, `UINT16`, `INT`, `INTEGER`, `INT32`, `UINTEGER`, `UINT32`, `LONG`, `INT64`, `ULONG`, `UINT64` |
| Floating point | `FLOAT`, `DOUBLE` |
| Fixed point | `DECIMAL`, `NUMERIC`, `DEC`, `FIXED`, `NUMBER` |
| String/LOB | `VARCHAR`, `TEXT`, `CLOB`, `BINARY`, `BLOB` |
| Other | `DATETIME`, `IPV4`, `IPV6`, `JSON` |

The table lists scalar types for TRANSACTION. For numeric ARRAY support, see the [data type reference](/dbms/sql/types/).

Conflict keys and index types follow TRANSACTION PRIMARY KEY and UNIQUE INDEX type policies. UPSERT
does not expand supported key types.

The following syntax is unsupported.

```text
-- Illustrative examples of unsupported syntax.
-- Combining INSERT SELECT with ON DUPLICATE KEY UPDATE is unsupported.
INSERT INTO ch8_up_device_state(device_id, status, alarm_count, updated_at)
SELECT device_id, status, alarm_count, updated_at
FROM staging_device_state
ON DUPLICATE KEY UPDATE SET status = 'UPDATED';

-- The MySQL VALUES(col) function is unsupported.
INSERT INTO ch8_up_device_state VALUES (1, 'ALARM', 1, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
ON DUPLICATE KEY UPDATE SET status = VALUES(status);

-- The EXCLUDED alias is unsupported.
INSERT INTO ch8_up_device_state VALUES (1, 'ALARM', 1, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
ON DUPLICATE KEY UPDATE SET status = EXCLUDED.status;

-- Conflict-target syntax is unsupported.
INSERT INTO ch8_up_device_state VALUES (1, 'ALARM', 1, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
ON CONFLICT (device_id) DO UPDATE SET status = 'ALARM';
```

Target-table restrictions are as follows.

- This page covers PRIMARY KEY and UNIQUE conflicts on TRANSACTION tables. You can also use the same SQL form for primary key conflicts in [LOOKUP](/dbms/tables/lookup/data-input-mutation/#upsert-lookup) and [VOLATILE](/dbms/tables/volatile/data-input-mutation/#on-duplicate-key-update) unless those tables use `AUTO_INCREMENT`. See the [DML reference](/dbms/sql/syntax/dml-syntax/#on-duplicate-key-update) for the common syntax.
- LOG and TAG DATA rows do not support upserts. For duplicate tag names in TAG METADATA, see the [DML reference](/dbms/sql/syntax/dml-syntax/#on-duplicate-key-update).
- Even a TRANSACTION table requires a PRIMARY KEY or UNIQUE INDEX for UPSERT.
- JSON path UNIQUE INDEX is not used as a conflict key.

## Conflicts and error handling {#conflicts-and-error-handling}

If multiple UNIQUE indexes identify the same existing row, it is updated once. If they conflict with
different existing rows, the statement fails because it cannot determine which row to update.

In the following example, two business keys conflict with different rows.

```sql
CREATE TRANSACTION TABLE ch8_up_user_contact (
    id INTEGER PRIMARY KEY,
    email VARCHAR(120),
    phone VARCHAR(40),
    note VARCHAR(80)
);

CREATE UNIQUE INDEX ch8_up_uidx_user_contact_email ON ch8_up_user_contact(email);
CREATE UNIQUE INDEX ch8_up_uidx_user_contact_phone ON ch8_up_user_contact(phone);

INSERT INTO ch8_up_user_contact VALUES (1, 'a@example.com', '010-0000-0001', 'user-a');
INSERT INTO ch8_up_user_contact VALUES (2, 'b@example.com', '010-0000-0002', 'user-b');

```

Only the following INSERT intentionally fails in this optional exercise.

```sql
-- email conflicts with id=1 and phone conflicts with id=2.
-- Conflicts with different rows cause the statement to fail without updating either row.
INSERT INTO ch8_up_user_contact VALUES (3, 'a@example.com', '010-0000-0002', 'ambiguous')
ON DUPLICATE KEY UPDATE SET note = 'updated';
```

This statement fails with `ERR-01418`. In the final query, check that IDs 1 and 2 retain the usernames `user-a`
and `user-b`, respectively.

The statement also fails and preserves existing rows if the `SET` result violates another UNIQUE
constraint or a `NOT NULL` constraint.

<a id="retransmission-and-current-state-ref"></a>

## Retransmission and current state {#retransmission-and-current-state}

An UPSERT that increments a counter will count repeats. Replaying the same event increments the
existing counter again. If you lose the COMMIT response, first check the business key and event
processing records to verify the outcome.

Simple overwrites maintain the latest state only when ingestion order matches event order. Define
source-time comparison and collection policies so late historical events do not overwrite newer
values. For changes spanning tables, also check [Commit Scope During Failures](/dbms/tables/transaction/transaction/).

## Operational recommendations {#operational-recommendations}

- Define PRIMARY KEY or UNIQUE INDEX first when the business key is clear.
- Use `SET count_col = count_col + 1` for cumulative counters.
- Use an upsert without `SET` to apply the source row’s values directly. Columns omitted from the list retain their existing values.
- For a table with several UNIQUE indexes, check the input in advance for keys that would conflict with different existing rows at the same time.
- When porting MySQL-compatible SQL, replace `VALUES(col)`, `EXCLUDED` and `ON CONFLICT` with syntax supported by Machbase.
- Avoid JSON path UNIQUE INDEX as an UPSERT key. If needed, extract the key into an ordinary column and create a UNIQUE INDEX there.

<a id="verify-results-and-clean-up-ref"></a>

## Verify results and clean up {#verify-results-and-clean-up}

After the successful examples, recheck the representative values and row counts. The following
results assume that you ran each valid SQL statement once, excluding intentional errors.

```sql
SELECT id, email, display_name, login_count
  FROM ch8_up_account_profile ORDER BY id;
SELECT device_name, last_state, event_count
  FROM ch8_up_latest_device_status;
SELECT external_device_id, device_name, owner_name
  FROM ch8_up_customer_device;
SELECT alias_name, tag_name, manually_checked FROM ch8_up_tag_alias_cache;
SELECT alarm_code, hit_count FROM ch8_up_alarm_counter;
SELECT id, status, count_value FROM ch8_up_tx_device_state ORDER BY id;
SELECT id, note FROM ch8_up_user_contact ORDER BY id;
```

| Sample | Expected result |
|---|---|
| account_profile | id=1 retained, display_name=ops-renamed, login_count=2 |
| latest_device_status | ALARM, event_count=2 |
| customer_device | One row for the external key, name compressor-a-renamed, owner line-2 |
| tag_alias_cache | tag_name=comp_a.temperature, manually_checked=1 retained |
| alarm_counter | OVER_TEMP hit_count=2 |
| tx_device_state | After ROLLBACK, only the original row with id=1, NORMAL and count_value=10 remains |
| user_contact | user-a and user-b at id=1 and id=2 remain unchanged |

```sql
DROP TABLE ch8_up_user_contact;
DROP TABLE ch8_up_tx_device_state;
DROP TABLE ch8_up_device_json_state;
DROP TABLE ch8_up_alarm_counter;
DROP TABLE ch8_up_tag_alias_cache;
DROP TABLE ch8_up_customer_device;
DROP TABLE ch8_up_latest_device_status;
DROP TABLE ch8_up_daily_device_summary;
DROP TABLE ch8_up_account_profile;
DROP TABLE ch8_up_asset_cache;
DROP TABLE ch8_up_device_state;
```

DROP targets only this page's example objects. For complex keys, compare attempted input with
existing conflicting rows side by side. Clarifying which row was intended for update helps identify
the cause.
