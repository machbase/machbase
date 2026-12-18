---
type: dbms-v2
title: "Find answers by task"
weight: 30
toc: true
original: /dbms/reference/ai-agent-reference/task-map/
description: "Choose the tables and query method based on the result the user needs."
nextstep: reference/ai-agent-reference/support-matrix
---

{{< dbms_since >}}

If someone asks you to total sensor readings across several units of equipment, check whether two units share a meter. You may need to distinguish **total building usage** from **a usage report for each unit**.

In the [shared meter example](/dbms-v2/cookbook/building/), units 5 and 7 share meter `M5`. The meter sent two values on the day in question, 2 and 9.

| What you need to know | What to aggregate and how to check the result |
|---|---|
| How much did building 4 use? | Count the meter once. Using `IN` to read the two measurements for the set of target meters gives a total of 11. |
| Do I include this usage in the report for each unit? | Keeping the link between each unit and the meter lets you display 11 for each unit. Adding those results counts the same readings twice and gives 22. |
| Do I show meters with no measurements? | Check that the `LEFT JOIN` starts with the list of meters and verify the placement of the time filter. Count measurements using a column from the measurement rows. |

## Checks by task {#checks-by-task}

Choose the result you need from the table. Start with the first page in the middle column, then see if you can answer the question in the last column.

| Task | What to check first | How to tell when you are done |
|---|---|---|
| First installation | [Installation](/dbms-v2/operations/install/) → [Getting started](/dbms-v2/getting-started/) | Did you connect to the intended address and port and read the edition and one sample row? |
| Table selection | [Selection criteria](/dbms-v2/schema-design/) → [Behavior by table type](/dbms-v2/tables/) | Does the edition meet your requirements for measurement time, editable values, query criteria and retention? |
| Bulk ingestion | [Integration methods](/dbms-v2/connect/concepts-common/) → [Input and export](/dbms-v2/connect/data-input-load-export/) | Did you compare the batch completion response and success and failure counts with both the input and the rows actually stored? |
| Writing SQL | [SQL syntax](/dbms-v2/sql/) → [Supported features](/dbms-v2/reference/support-scope-constraints/) | Do the meaning of one row, the sample results and the handling of ties and NULLs match the request? |
| SDK selection | [Choosing an Integration Method](/dbms-v2/connect/selection-integration-method/) → [SDK Support](/dbms-v2/connect/sdk-support-scope/) | Does the driver you actually use support the required binding, fetching and diagnostics? |
| Performance diagnosis | [Baseline measurements](/dbms-v2/operations/tuning/performance-approach/) → [Tuning by symptom](/dbms-v2/operations/tuning/) | Did you compare results before and after the change with the same input, time range and result count? |
| Failure diagnosis | [Troubleshooting](/dbms-v2/troubleshooting/) → [Error Codes](/dbms-v2/reference/error-codes/) | Did you record the cause, action, recovery status and how to prevent recurrence? |
| Backup and recovery | [Backup scope and mounting](/dbms-v2/operations/admin/backup-restore-mount/) → [Verify a restore](/dbms-v2/cookbook/check-restore/) | Have you only queried the image, or have you also verified a restore in a separate environment? |
| Export results with COPY | [File export](/dbms-v2/files/export/) → [COPY TO FILE](/dbms-v2/sql/syntax/copy-syntax/) | Did you reopen the new file and compare row counts and representative values against the original query? |

For writes, deletions or restarts, identify the target and scope of impact, then use the [operations checklist](/dbms-v2/reference/ai-agent-reference/operations-checklist/).

## 9.0 statements and result types {#9-0-statements-and-result-types}

{{< dbms_since "v9.0.0" >}}

- **The result type changed for the same prepared statement.** Use [Result metadata after execution](/dbms-v2/connect/concepts-common/#param90) to compare the new type and bindings.
- **Table creation failed but my earlier changes remain.** Check the [DDL outcome](/dbms-v2/tables/transaction/transaction/#ddl-outcome) and the rows actually stored before retrying.
- **Different errors have the same SQLSTATE.** Record both [SQLSTATE](/dbms-v2/reference/sqlstate/) and the product error number.
