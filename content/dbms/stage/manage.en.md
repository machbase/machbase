---
type: dbms
title: "Create and manage stages"
weight: 20
toc: true
description: "Choose who manages a server directory. Learn when to rename a stage and when to register a new location."
nextstep: stage/storage
aliases:
  - /dbms/files/stage/manage/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

**Who manages access?** Keep SYS as owner if users only work with files. To let a team manage the
name and grants, have SYS register the stage under the team’s account.

## Register a stage for an owner {#owner}

This example is independent of the [sensor exercise](/dbms/stage/quick-start/). Create
`/srv/analyst/inbox` on the server with a file called `upload.csv`. As SYS, assign the stage to the
existing account ANALYST.

```sql
CREATE STAGE ANALYST.INBOX
    LOCATION '/srv/analyst/inbox'
    READ WRITE
    COMMENT 'Daily CSV';
DESC STAGE ANALYST.INBOX;
```

Connect as ANALYST and run these statements without an additional `GRANT`. Owners can omit their own
qualifier, here `ANALYST.`.

```sql
LIST STAGE INBOX;
SELECT * FROM READ('@INBOX/upload.csv', 'header=true') LIMIT 5;
```

- Names are unique within each owner’s namespace in the current logical database. Use unquoted owner and stage names.
- `LOCATION` accepts an existing absolute directory on the server, a local `file://` URI or a [remote base URL](/dbms/stage/storage/).
- `IF NOT EXISTS` preserves the location and privileges of an existing stage. Check the actual location with `DESC STAGE` after deployment.

## Rename without moving files {#rename}

Run as SYS or the owner. The stage ID and grants stay the same. Update application SQL that refers
to the old name.

```sql
ALTER STAGE ANALYST.INBOX RENAME TO DAILY_INPUT;
DESC STAGE ANALYST.DAILY_INPUT;
```

## Switch to another location {#move}

1. As SYS, register the new location and profile under another name.
2. Grant the required [privileges](/dbms/stage/privileges/) and check the listing and sample data as the intended user.
3. Update views and applications, then close any open cursors. A stage in use or referenced by a view cannot be renamed or dropped.
4. Drop the old definition once it is unused.

```sql
DROP STAGE IF EXISTS ANALYST.DAILY_INPUT;
```

The file `upload.csv` remains. Reusing the name creates a new ID without the old grants. Drop any
stages an account owns before removing the account.

[CREATE, ALTER and DROP syntax](/dbms/sql/syntax/stage-syntax/#create)
