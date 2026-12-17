---
type: docs
title: '19. Troubleshooting'
weight: 190
toc: true
aliases:
  - /dbms-9.0/troubleshooting/
---

{{< dbms_since >}}

This chapter addresses operational problems in Machbase through symptom identification,
diagnosis, resolution, and prevention.

{{< callout type="info" >}}
Before classifying a problem, check server status with `machadmin -e`. Record recent errors
from `$MACHBASE_HOME/trc/machbase.trc` and the client's `ERR-XXXXX` code.
{{< /callout >}}

## Chapter contents

| Order | Section | Content |
|-----:|------|------|
| 19.1 | [Troubleshooting Approach](./troubleshooting/) | Symptom collection, diagnostic commands, log and error code analysis |
| 19.2 | [Server and Connection Problems](./server-connection/) | Server startup, remote access, authentication errors |
| 19.3 | [Ingestion and Loading Problems](./item/) | Append and CSV import errors |
| 19.4 | [Query and Performance Problems](./performance/) | Slow queries, empty results, memory, transaction conflicts |
| 19.5 | [Backup and Recovery Problems](./recovery-backup/) | BACKUP, RESTORE, MOUNT, and UMOUNT errors |
| 19.6 | [Cluster Problems](./cluster/) | Node state and Cluster Edition errors |
| 19.7 | [ROLLUP Problems](./rollup/) | Aggregation lag, result differences, and rebuild decisions |
| 19.8 | [Resolve ties in time-series SQL](./tie-conflict/) | `ERR-02391`, `TIE`, `ROWS`, SQLSTATE `21000` |

[ERR-02392 · Recursive CTE input restrictions](../reference/error-codes/#recursive-input)

For TAG and LOOKUP UPDATE/DELETE predicate errors, see the constraints and troubleshooting
page in the relevant table chapter.

After resolving a problem, record the cause, corrective action, verification queries, and
prevention measures in the operations log.

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

If COPY reports COMPLETION_UNKNOWN, check the object before retrying.

[13.12 Troubleshooting and limits](/dbms/dfe/troubleshooting/) · [COPY TO FILE](/dbms/reference/sql/syntax/copy-syntax/)
