---
type: docs
title: '20.8.5 constraints-index'
weight: 50
toc: true
aliases:
  - /dbms-9.0/reference/ai-agent-reference/constraints-index/
---

{{< dbms_since >}}

For constraint questions, check the target object and execution path as well as the feature name.

| Constraint Category | Canonical Reference |
|-----------|------|
| Edition and table type | [Support Scope and Constraints](/dbms/reference/support-scope-constraints/) |
| SQL predicates and SET targets | [SQL Syntax Dictionary](/dbms/reference/sql/syntax/) |
| TAG | [TAG Constraints and Troubleshooting](/dbms/tag-table-usage/constraints-errors-troubleshooting/) |
| ROLLUP | [ROLLUP Constraints and Troubleshooting](/dbms/troubleshooting/rollup/) |
| LOG | [LOG Constraints and Troubleshooting](/dbms/log-table-usage/constraints-errors-troubleshooting/) |
| TRANSACTION | [TRANSACTION Constraints and Troubleshooting](/dbms/rdb-table-usage/constraints-errors-troubleshooting/) |
| LOOKUP | [LOOKUP Constraints and Troubleshooting](/dbms/lookup-table-usage/constraints-errors-troubleshooting/) |
| VOLATILE | [VOLATILE Constraints and Troubleshooting](/dbms/volatile-table-usage/constraints-errors-troubleshooting/) |

When an error occurs, preserve the complete SQL, schema, edition, server version, and error code,
then compare them with the allowed conditions in the canonical reference.

## 9.0 SQL checks

{{< dbms_since "v9.0.0" >}}

Send one statement per request. Explain the prior commit when combining DDL and DML. Use DATETIME
for TAG BASETIME and type NULL parameters explicitly.

[Compatibility](../../support-scope-constraints/compatibility-version/#upgrade90)
