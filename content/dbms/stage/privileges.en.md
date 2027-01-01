---
type: dbms
title: "Owners and access privileges"
weight: 50
toc: true
description: "Check the stage mode, each user’s privileges and storage access before reading or writing."
nextstep: stage/file-actions
aliases:
  - /dbms/files/stage/privileges/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

If you can create a report but cannot open it, run `DESC STAGE SYS.REPORTS`. With `CAN_WRITE=1` and
`CAN_READ=0`, you can create files but cannot read or list them.

## Administrative rights {#roles}

| Task | Internal | External |
|---|---|---|
| Create | Users create their own | SYS only |
| SET READ ONLY / READ WRITE | SYS or owner | SYS |
| Rename, grant, revoke, drop | SYS or owner | SYS or owner |

A personal space cannot be shared. Named stage grants apply in every logical database. Before dropping an account, drop its named stages and empty its personal space.

## Privileges by operation {#actions}

| Operation | Stage privilege | Also required |
|---|---|---|
| [SELECT](/dbms/stage/listing/#browse) | READ | Storage must allow listing |
| PUT | WRITE | READ WRITE mode. No overwrites. |
| GET | READ | Write access to the local folder |
| `READ()` and schema inspection | READ | Source must be readable |
| `VALIDATE COPY`, `COPY … FROM FILE` | READ | INSERT on the target table |
| `COPY … TO FILE` | WRITE | READ WRITE mode, access to the query inputs and storage write access |

Direct paths and URIs use
[DIRECTORY and ENDPOINT privileges](/dbms/reference/support-scope-constraints/privileges/#file-actions).
`READ ON STAGE` does not grant direct path access. Likewise, `COPY ON DIRECTORY` does not grant
write access to `@SYS.REPORTS/…`.

## Permissions for changes {#changes}

> **Deletion risk.** With `WRITE` alone, a user who knows a file path can delete it. `ROLLBACK` cannot undo file changes.

| Operation | Source or working location | Target |
|---|---|---|
| COPY FILE / DIRECTORY | READ | WRITE |
| `file://` → STAGE | DIRECTORY READ | WRITE |
| STAGE → `file://` | READ | DIRECTORY COPY |
| RENAME FILE / DIRECTORY | READ + WRITE | WRITE |
| DROP FILE | WRITE | — |
| ADD DIRECTORY / DROP DIRECTORY RESTRICT | WRITE | — |
| DROP DIRECTORY CASCADE | READ + WRITE | — |

For a copy within one stage, combine both columns. With WRITE alone B can execute the first statement. The second requires READ as well. Use disposable test files for these independent examples.

```sql
ALTER STAGE SYS.DATA DROP FILE 'scratch.csv';
ALTER STAGE SYS.DATA RENAME FILE 'draft.csv' TO 'final.csv';
```

READ ONLY blocks changes even for SYS and the owner. Storage permissions also apply.

## Pause writes or revoke one grant {#pause}

This changes REPORTS from the [External exercise](/dbms/stage/quick-start/). Run one step at a
time as SYS after the export and before dropping the stage.

```sql
ALTER STAGE REPORTS SET READ ONLY;
REVOKE WRITE ON STAGE REPORTS FROM ANALYST;
ALTER STAGE REPORTS SET READ WRITE;
```

| After | WRITE grant for ANALYST | ANALYST’s CAN_WRITE |
|---|---|---:|
| Initial setup | Present | 1 |
| `SET READ ONLY` | Present | 0 |
| `REVOKE WRITE` | Absent | 0 |
| `SET READ WRITE` | Absent | 0 |

Users who retained their WRITE grants can resume writing. To restore ANALYST’s original access, run
the following as SYS.

```sql
GRANT WRITE ON STAGE REPORTS TO ANALYST;
```

- On a `READ ONLY` stage, `GRANT READ, WRITE` fails as a whole. It does not grant READ either.
- Changes apply on the next execution and the next file open. PUT and GET recheck privileges during transfer. Revocation or switching to READ ONLY can interrupt a transfer. PUT checks again before publishing. Server-side operations on files already open may still complete.
- Shared views and prepared SQL check the current privileges of the caller. Use `M$SYS_STAGES` for effective rights and `M$SYS_STAGE_GRANTS` for [explicit grants](/dbms/reference/system-catalog/meta/#stage-grants).

[Let ALICE upload and download](/dbms/stage/transfer/#share)

## Share files between SYS and ALICE {#share}

Only SYS can use its own `@~`. Grants cover the whole stage, so create a fresh MYSTAGE for selected files. Start with an existing ALICE account and an unused stage name.

### 1. SYS

```sql
CREATE STAGE MYSTAGE;
-- ALTER STAGE MYSTAGE COPY FILE '@~/data.csv' TO 'data.csv';
GRANT READ, WRITE ON STAGE SYS.MYSTAGE TO ALICE;
SELECT PRIVILEGE FROM M$SYS_STAGE_GRANTS
WHERE OWNER_NAME = 'SYS' AND STAGE_NAME = 'MYSTAGE' AND GRANTEE_NAME = 'ALICE'
ORDER BY PRIVILEGE;
```

Uncomment the copy only if data.csv exists and is meant for sharing. Expect READ and WRITE. A READ ONLY stage rejects the whole grant if it includes WRITE.

### 2. ALICE

```sql
COPY (SELECT CAST(7 AS LONG) AS ID) TO FILE '@SYS.MYSTAGE/alice.csv' FORMAT CSV;
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES FROM '@SYS.MYSTAGE/' ORDER BY RELATIVE_PATH;
SELECT ID FROM READ('@SYS.MYSTAGE/alice.csv', 'header=true');
```

The query returns 7. Storage is charged to SYS, the owner.

### 3. SYS · REVOKE

Starting with both grants, choose one row and repeat the SELECT in step 1.

| SQL | Remaining access |
|---|---|
| `REVOKE WRITE ON STAGE SYS.MYSTAGE FROM ALICE;` | List and read |
| `REVOKE READ ON STAGE SYS.MYSTAGE FROM ALICE;` | Create and delete known files, no listing |
| `REVOKE READ, WRITE ON STAGE SYS.MYSTAGE FROM ALICE;` | None (zero rows) |

REVOKE keeps files. It applies at the next execution and file open. Active PUT and GET transfers can be interrupted. As SYS remove only test files and drop the stage when empty.

```sql
ALTER STAGE SYS.MYSTAGE DROP FILE 'alice.csv';
-- ALTER STAGE SYS.MYSTAGE DROP FILE 'data.csv';
DROP STAGE SYS.MYSTAGE;
```
