---
type: dbms
title: "STAGE · File locations and privileges"
weight: 234
toc: true
description: "Register, inspect, alter or drop a stage, list files and manage read and write privileges."
nextstep: sql/syntax/read-syntax
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Use an object name such as `SYS.PLC_DATA` in management statements. For file operations, use a
quoted string with `@` and a relative path, such as `'@SYS.PLC_DATA/part-01.csv'`. The
[sensor CSV tutorial](/dbms/files/stage/quick-start/) shows the sequence and results.

| Task | Statements | Who can run them |
|---|---|---|
| Register or change mode | [CREATE](#create) · [ALTER SET](#alter) | SYS |
| Manage a stage | [ALTER RENAME](#alter) · [DROP](#drop) · [GRANT](#grant) · [REVOKE](#revoke) | SYS or the owner |
| Inspect definitions | [SHOW](#show) · [DESC](#desc) | Limited to stages visible to the account |
| List files | [LIST](#list) | READ required |

Run examples individually. REPORTS and ANALYST refer to the output stage and user in the tutorial.
`REVOKE`, `ALTER` and `DROP` change existing settings.

## CREATE STAGE {#create}

{{< sql_syntax name="create-stage" >}}

```sql
CREATE STAGE IF NOT EXISTS PLC_DATA
    LOCATION '/data/factory/plc'
    READ ONLY COMMENT 'PLC input';
```

| Clause | Meaning and default |
|---|---|---|
| `IF NOT EXISTS` | Keeps an existing stage with the same owner and name, including its grants |
| `[owner.]name` | Unquoted identifiers. Defaults to SYS ownership at creation |
| `LOCATION` | Required. Existing absolute directory, local file URI or remote base URL ending in `/` |
| `PROFILE` | Server profile required for S3. Keep credentials out of SQL |
| `READ ONLY` · `READ WRITE` | Read-only by default. Write support depends on [storage](/dbms/files/stage/storage/) |
| `COMMENT` | Optional description |

## SHOW STAGES {#show}

{{< sql_syntax name="show-stages" >}}

```sql
SHOW STAGES;
```

Returns `OWNER_NAME`, `NAME`, `PROVIDER`, `ACCESS_MODE`, `CAN_READ`, `CAN_WRITE` and `COMMENT`. For
the enabled flag, check [M$SYS_STAGES](/dbms/reference/system-catalog/meta/#stages).

## DESC STAGE {#desc}

{{< sql_syntax name="desc-stage" >}}

```sql
DESC STAGE SYS.PLC_DATA;
```

Adds `STAGE_ID`, `LOCATION`, `PROFILE`, `CREATED_TIME` and `MODIFIED_TIME` to the SHOW columns.
Omitting the owner only looks up stages owned by the current user.

## LIST STAGE {#list}

{{< sql_syntax name="list-stage" >}}

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 100;
```

Returns up to 100 relative paths in order, starting with the given `PREFIX` and strictly after the
`AFTER` path. See [supported storage](/dbms/files/stage/storage/) and
[pagination](/dbms/files/stage/listing/#pages).

## GRANT ON STAGE {#grant}

{{< sql_syntax name="grant-stage" >}}

```sql
GRANT READ ON STAGE SYS.PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

REPORTS must be in `READ WRITE` mode. A `READ ONLY` stage rejects the entire grant if it includes
WRITE. [Compare modes and grants](/dbms/files/stage/privileges/#pause)

## REVOKE ON STAGE {#revoke}

{{< sql_syntax name="revoke-stage" >}}

```sql
REVOKE WRITE ON STAGE SYS.REPORTS FROM ANALYST;
```

ANALYST keeps the READ grant. The change takes effect on the next execution or file open.

## ALTER STAGE {#alter}

{{< sql_syntax name="alter-stage" >}}

```sql
ALTER STAGE SYS.REPORTS SET READ ONLY;
ALTER STAGE SYS.REPORTS RENAME TO OLD_REPORTS;
```

Use just the new name after `RENAME TO`. To change the location or profile,
[switch to a new stage](/dbms/files/stage/manage/#move).

## DROP STAGE {#drop}

{{< sql_syntax name="drop-stage" >}}

```sql
DROP STAGE IF EXISTS SYS.OLD_REPORTS;
```

Open cursors or dependent views prevent a rename or drop.
[Troubleshoot errors](/dbms/files/stage/operations/#errors)
