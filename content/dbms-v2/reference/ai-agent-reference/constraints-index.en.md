---
type: dbms-v2
title: "Find feature limits"
weight: 50
toc: true
original: /dbms/reference/ai-agent-reference/constraints-index/
description: "To check whether a feature is supported, identify the server version, the target table, and where the operation runs."
nextstep: reference/ai-agent-reference/terminology-disambiguation
---

{{< dbms_since >}}

> Can I find the devices in a building with recursive SQL and read their usage from a TAG table?

Even within a single statement, the answer depends on **where the query reads the table**. In 9.0 Standard, use TRANSACTION tables for the anchor and recursive terms of `WITH RECURSIVE`. After traversing the hierarchy, you can join the result to a TAG table. In the [building usage exercise](/dbms-v2/cookbook/building/), `BIM_NODE` holds building and device relationships and `BIM_USAGE` holds the measurements.

| Where the error occurs | What to check |
|---|---|
| Selecting the initial node or finding the next node | Check whether the query reads TAG directly, through a view or through another CTE. Locate the input named in [ERR-02392](/dbms-v2/reference/error-codes/#recursive-input). |
| SELECT after the traversal | Check for duplicate meter names and inspect the time range. The same meter may belong to multiple units of equipment. |

## Questions by restriction {#questions-by-restriction}

| Category | Questions that narrow down the check |
|---|---|
| [Editions and table types](/dbms-v2/reference/support-scope-constraints/) | Does this table type in Cluster support the feature I used in Standard? |
| [SQL conditions and SET targets](/dbms-v2/sql/syntax/) | Can I also change a column in `SET` if I can use it in a search condition? |
| [TAG](/dbms-v2/tables/tag/constraints-errors-troubleshooting/) | Is the tag name enough? What time range must I specify for the measurements? |
| [ROLLUP](/dbms-v2/troubleshooting/rollup/) | Does catching up on late arrivals work the same way as correcting a period already processed? |
| [LOG](/dbms-v2/tables/log/constraints-errors-troubleshooting/) | Can I keep using this table type if I need to edit a stored log row? |
| [TRANSACTION](/dbms-v2/tables/transaction/constraints-errors-troubleshooting/) | If the second UPDATE affects zero rows, can the first change still commit? |
| [LOOKUP](/dbms-v2/tables/lookup/constraints-errors-troubleshooting/) | How does updating a single code differ from updating several matching reference values? |
| [VOLATILE](/dbms-v2/tables/volatile/constraints-errors-troubleshooting/) | Can I reload the values after a restart? Did I specify the primary key when changing a row? |

If an error occurs, save the version, edition, table definition, original SQL and full error text together. Remove credentials when asking for help, but keep the relevant column names, types and relationships between conditions.

## 9.0 SQL checks {#9-0-sql-checks}

{{< dbms_since "v9.0.0" >}}

- Check **statement boundaries**. Send one statement per SQL request. A recursive CTE and the final SELECT that uses it form a single statement. Send them together.
- Check **when the commit occurs**. If DDL follows a data change, check separately whether execution reached the [implicit commit before DDL](/dbms-v2/tables/transaction/transaction/#ddl90).
- Check **each column’s role and type**. Use `DATETIME` for the `BASETIME` column of a TAG table. If Machbase cannot infer a parameter type, pass a [typed NULL](/dbms-v2/connect/concepts-common/#bind90).

When migrating a statement from an older version, also check [changes in 9.0](/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90).
