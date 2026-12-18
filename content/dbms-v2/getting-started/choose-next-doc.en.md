---
type: dbms-v2
title: Choose a learning path by task
weight: 95
toc: true
original: /dbms/getting-started/choose-next-doc/
description: Start with the task at hand, whether you collect sensor data, check CSV files, develop applications, or respond to incidents.
---

{{< dbms_since >}}

## Hands-on exercises {#hands-on-exercises}

{{< v2-cards >}}
getting-started/first-sensor|Connect a temperature sensor|Store the first reading with a tag name and timestamp.
getting-started/first-file|Open a CSV before creating a table|Inspect columns and values in a server-side file with SQL.
ingestion/validate-load|Find rejected rows in a file|Check invalid values and duplicate keys, then retry only the rows that need correction.
getting-started/first-query|Find the latest readings and changes|Compare readings from the same sensor over time.
getting-started/first-python|Query from Python|Connect, run a query, and process the result in your application.
cookbook|Work through a field example|Investigate stops, handle missing values, calculate usage, or search documents.
{{< /v2-cards >}}

## Questions to Answer Before Designing {#questions-to-answer-before-designing}

Suppose you install two temperature sensors. One sends a reading every second, the other every ten seconds. How you compare these records depends on the question you need to answer.

| What you need | Decide first | Read next |
|---|---|---|
| Current temperature and temperature an hour ago | Whether to keep the history or just the current state | [Choose a table](/dbms-v2/schema-design/), [TAG](/dbms-v2/tables/tag/), [VOLATILE](/dbms-v2/tables/volatile/) |
| Last temperature when the equipment stopped | Whether to match by event time or arrival time | [LOG](/dbms-v2/tables/log/), [State before a stop](/dbms-v2/cookbook/before-stop/) |
| Temperature difference between the sensors | Which to use when times differ: a previous reading, the nearest reading, or an estimate | [Choose a time join](/dbms-v2/query/joins/) |
| A month of readings on one chart | Whether to aggregate intervals or select individual observations | [SAMPLE BY](/dbms-v2/query/sample/), [SUBSAMPLE](/dbms-v2/query/subsample/) |
| Late or duplicate readings | Which readings can be corrected and which keys identify duplicates | [Change policy](/dbms-v2/schema-design/alter-data-mutation-policy/), [Ingestion](/dbms-v2/ingestion/) |
| Monthly reports by machine and incident reconstruction | Retention periods for raw readings and aggregates | [ROLLUP](/dbms-v2/tables/rollup/), [Retention policies](/dbms-v2/operations/admin/policy-data-retention/) |

## Next Paths {#next-paths}

| Task | Start with | Also check |
|---|---|---|
| Understand storage and querying | [Core concepts](/dbms-v2/concepts/) | [Storage and SQL execution](/dbms-v2/architecture/storage/) |
| Maintain reference data and work histories | [LOOKUP](/dbms-v2/tables/lookup/) | [TRANSACTION](/dbms-v2/tables/transaction/) |
| Query files on the server and export results | [Query files directly](/dbms-v2/files/read/) | [Write files](/dbms-v2/files/export/) |
| Insert and query data from applications | [Choose an integration](/dbms-v2/connect/selection-integration-method/) | [SDK support matrix](/dbms-v2/connect/sdk-support-scope/) |
| Diagnose SQL errors during development and execution | [SQL reference](/dbms-v2/sql/) | [Error reference](/dbms-v2/reference/error-codes/) |
| Search equipment documents and build answers from evidence | [AI and vector search](/dbms-v2/ai-search/) | [Search equipment manuals](/dbms-v2/cookbook/manual-search/) |
| Manage operations, backups, and access | [Operations and deployment](/dbms-v2/operations/) | [Backup and recovery](/dbms-v2/operations/admin/backup-restore-mount/), [Users and privileges](/dbms-v2/operations/security/) |
| Diagnose slow ingestion, query latency, and failures | [Troubleshooting](/dbms-v2/troubleshooting/) | [Performance tuning](/dbms-v2/operations/tuning/) |

## Before using your own data {#before-using-your-own-data}

1. Check the version and edition. The Machbase 9.0 exercises for time series SQL extensions, DFQ, and AI vector search use Standard Edition. For Cluster Edition, consult the [edition matrix](/dbms-v2/reference/support-scope-constraints/edition/).
2. Load a small representative dataset and check the queries you will run most often. Separate records you must retain across restarts from state you can reconstruct.
3. Measure ingestion rate, query latency, and storage use in your environment. Adjust the ingestion method, indexes, aggregates, and retention policies accordingly.
