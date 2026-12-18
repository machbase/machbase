---
type: dbms-v2
toc: true
title: Documentation changes
weight: 20
description: Review new exercises and corrections to the documentation. For product dates, see the release notes for your package.
---

## First revision of the Unified v2 guide {#first-revision-of-the-unified-v2-guide}

| Topic | New in the manual |
|---|---|
| Product overview | Connect readings and maintenance history for [a motor at the edge](/dbms-v2/getting-started/edge-platform/). |
| Quick start | Go from [one sensor](/dbms-v2/getting-started/first-sensor/) to [two motors](/dbms-v2/getting-started/first-query/), check the latest values and changes, and summarize the results in Python. |
| SQL | [Syntax diagrams](/dbms-v2/sql/grammar/) and [individual function examples](/dbms-v2/sql/functions/) |
| Analysis | [Compare time joins](/dbms-v2/query/joins/) and [six ways to choose samples](/dbms-v2/query/subsample/). |
| Operations | [Express warnings and query limits](/dbms-v2/operations/license/) and [error 3038](/dbms-v2/troubleshooting/express-3038/) |
| Use cases by industry | [Factory, energy, robotics, and AI exercises](/dbms-v2/cookbook/) |

## Corrections to watch for {#corrections-to-watch-for}

- Removed an extra line break in the decimal comma option for [CSV](/dbms-v2/files/read/formats/csv/#example-9) and [TSV](/dbms-v2/files/read/formats/tsv/#example-9). The two values sum to 3,234.75.
- Clarified the difference between [mounting a backup image](/dbms-v2/operations/admin/backup-restore-mount/) and switching the connection to another logical database.
- Separated data verification from deletion in [Verify the installation](/dbms-v2/operations/install/validation-checklist/) so that you remove only the practice table you created.
- The [function reference](/dbms-v2/sql/functions/) combines runnable examples with the full syntax. Blocks containing `Mach>` are transcripts showing both input and output.
