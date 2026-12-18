---
type: dbms-v2
title: "Compose and verify SQL"
weight: 80
toc: true
original: /dbms/reference/ai-agent-reference/sql-generation-rules/
description: "Check the supported syntax, input constraints, and expected row count before writing the statement."
nextstep: reference/ai-agent-reference/sdk-api-selection-rules
---

{{< dbms_since >}}

Give the AI agent both the input file and the table definition so it can check **whether the SQL runs** and **whether the values land in the correct columns** separately.

> I store temperature and humidity in Machbase 9.0 Standard.
> The table lists temperature before humidity. The CSV lists humidity 65 followed by temperature 23.
> Both columns are DOUBLE. Which SQL can I use to check the data without writing it, and how do I map the columns correctly?

The two numbers share a type, so conversion can succeed even if you swap them. Check the validation success message and the actual values, **temperature 23 and humidity 65**. Reproduce this situation in the [name mapping exercise](/dbms-v2/sql/syntax/validate/#mapping).

## Before generating SQL {#before-generating-sql}

| Information to verify | How it affects the answer |
|---|---|
| Server version and edition | Distinguish [available features](/dbms-v2/reference/support-scope-constraints/) from behavior in earlier versions. |
| Database, owner and table type | Verify the target to avoid running the statement against another object with the same name. |
| Column definitions and one or two input rows | Compare column names, types and defaults using `DESC` in `machsql` or metadata from the SDK. |
| Tool and request format | Distinguish `machsql` built-in commands, SQL statements and driver code for binding parameters. |
| Expected result | Define the expected row count and representative values. Distinguish NULL from zero. |

Check clause order in the [syntax diagrams](/dbms-v2/sql/grammar/), then check restrictions on combinations in the [syntax reference](/dbms-v2/sql/syntax/). For functions, check the [arguments and return types](/dbms-v2/sql/functions/) as well.

## SQL generation rules {#sql-generation-rules}

- Check SQL keywords, functions, hints and transaction behavior in the [Machbase SQL reference](/dbms-v2/sql/).
- You can bind values. For identifiers such as table and column names, use names verified against the schema.
- Decide whether time and distance ranges include their endpoints. Before `DELETE` or `UPDATE`, use SELECT with the same conditions to verify the affected rows and count.
- Specify `ORDER BY` when the display order matters. Include a key that distinguishes tied rows if their relative order is significant.
- In exercises, separate creation, verification and cleanup. If a name matches a production object, recheck the target.

### When file columns change {#when-file-columns-change}

{{< dbms_since "v9.0.0" >}}

Once you have `ZZ_MAP` and the corrected CSV from the [mapping example](/dbms-v2/sql/syntax/validate/#mapping), validate the file with **one of these two methods**. The database server must be able to read the file.

If the **input order is fixed as LABEL, ID**, list the target columns in that order.

```sql
VALIDATE COPY ZZ_MAP(LABEL, ID)
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true');
```

To **match header names**, omit the list and use `BY NAME`.

```sql
VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true') BY NAME;
```

Each validation passes two rows and inserts zero. You cannot combine an explicit list of target columns with `BY NAME` in the same statement. Check the [actual input values](/dbms-v2/files/read/) to confirm that the headers mean what your application expects.

## 9.0 SQL checks {#9-0-sql-checks}

{{< dbms_since "v9.0.0" >}}

1. Send one statement per SQL request from a driver. If a file contains several statements, `machsql` sends each one as a separate request.
2. If DDL follows DML, check the [result of the commit before DDL](/dbms-v2/tables/transaction/transaction/#ddl-outcome). A later statement can fail after the earlier write has committed.
3. Use `DATETIME` for `BASETIME` in a TAG table. If the context does not determine the type of a bound NULL, specify it explicitly.

If an error occurs, compare the original SQL, table definition and full error text with [Troubleshooting](/dbms-v2/troubleshooting/) and [9.0 compatibility](/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90).
