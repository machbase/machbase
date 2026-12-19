---
type: dbms
title: NEXTVAL
weight: 60
toc: true
funcgroup: Sessions
description: Insert the next value into a LOOKUP table's SEQUENCE column. NEXTVAL cannot run in a standalone SELECT.
aliases:
  - /dbms/reference/sql/functions/nextval/
  - /dbms-9.0/reference/sql/functions/nextval/
---

**Example for Machbase 9.0 Standard**

Check that `V2_SEQ` does not exist in your empty practice database, then run the statements in order.

```sql
CREATE LOOKUP TABLE V2_SEQ (
    id LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    name VARCHAR(16)
);
INSERT INTO V2_SEQ (id,name) VALUES (NEXTVAL(id), 'pump');
SELECT id, name FROM V2_SEQ;
```

The first row has ID 1 and the name pump. The increment applies to the sequence column of the INSERT target.

When you finish, drop only the table you created for the exercise.

```sql
DROP TABLE V2_SEQ;
```

## Syntax and usage {#reference}

{{< dbms-cut >}}

{{< dbms_since "v8.5.0" >}}

`NEXTVAL` returns the next automatic value for a LOOKUP table SEQUENCE column as `INT64`.
It can be used only in an `INSERT` value expression.

### Syntax {#syntax}

```sql
NEXTVAL(sequence_column)
```

- `sequence_column` must be created with `PROPERTY(SEQUENCE=...)`.
- It cannot be used outside `INSERT`, such as in SELECT or WHERE.
- Pass exactly one SEQUENCE column from the same INSERT target table.

---

### Create a sequence column {#create-a-sequence-column}

SEQUENCE columns are supported on LOOKUP `LONG` or `INT64` columns.
`PROPERTY(SEQUENCE=1)` sets the starting value to 1.

```sql
CREATE LOOKUP TABLE seq_lookup (
    id   LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    name VARCHAR(64)
);
```

---

### Use NEXTVAL {#use-nextval}

```sql
-- Insert automatic IDs with NEXTVAL
INSERT INTO seq_lookup (id, name) VALUES (NEXTVAL(id), 'sensor-a');
INSERT INTO seq_lookup (id, name) VALUES (NEXTVAL(id), 'sensor-b');
INSERT INTO seq_lookup (id, name) VALUES (NEXTVAL(id), 'sensor-c');

-- How to verify it
SELECT * FROM seq_lookup ORDER BY id;
```

| id | name |
|---:|---|
| 1 | sensor-a |
| 2 | sensor-b |
| 3 | sensor-c |

For the second example, drop the practice table only if you created it.

```sql
DROP TABLE seq_lookup;
```

---

### Considerations {#considerations}

- `NEXTVAL` can be used only in `INSERT`.
- SEQUENCE columns are supported only in **LOOKUP tables**. They are unavailable in TAG, LOG,
  VOLATILE, and TRANSACTION tables.
- Types other than `LONG`/`INT64`, ordinary columns, and `SELECT`/`WHERE` calls cause errors.
- Sequence values may not be reused after transaction rollback or errors, so gaps may occur.
- For the DDL details, see [Sequence columns in LOOKUP tables](/dbms/tables/lookup/sequence-column/).
