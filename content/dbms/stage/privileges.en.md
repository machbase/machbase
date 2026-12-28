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

## Who can manage a stage? {#roles}

| Action | SYS | Owner | Grantee |
|---|:---:|:---:|:---:|
| Create or change access mode | Yes | — | — |
| Rename or drop | Yes | Yes | — |
| Grant, revoke, view location and profile | Yes | Yes | — |
| Use files | Within mode | Within mode | Within grants and mode |

The **mode** applies to everyone. Even SYS and the owner cannot write to a stage in the default
`READ ONLY` mode. **Grants** determine what other users can do within that mode.

## Privileges by operation {#actions}

| Operation | Stage privilege | Also required |
|---|---|---|
| `LIST STAGE` · [SELECT](/dbms/stage/listing/#browse) | READ | Storage must allow listing |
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

This changes REPORTS from the [first exercise](/dbms/stage/quick-start/). Run one step at a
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
- Changes apply on the next execution and the next file open. A transfer already in progress can finish.
- Shared views and prepared SQL check the current privileges of the caller. Use `M$SYS_STAGES` for effective rights and `M$SYS_STAGE_GRANTS` for [explicit grants](/dbms/reference/system-catalog/meta/#stage-grants).
