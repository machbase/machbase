---
type: dbms
toc: true
title: Documentation changes
weight: 20
description: Review new exercises and corrections to the documentation. For product dates, see the release notes for your package.
---

## Changes to the unified manual {#manual-updates}

| Topic | New in the manual |
|---|---|
| Product overview | Connect readings and maintenance history for [a motor at the edge](/dbms/getting-started/edge-platform/). |
| Quick start | Go from [one sensor](/dbms/getting-started/first-sensor/) to [two motors](/dbms/getting-started/first-query/), check the latest values and changes, and summarize the results in Python. |
| SQL | [Syntax diagrams](/dbms/sql/grammar/) and [individual function examples](/dbms/sql/functions/) |
| Analysis | [Compare time joins](/dbms/query/joins/) and [six ways to choose samples](/dbms/query/subsample/). |
| Operations | [Express warnings and query limits](/dbms/operations/license/) and [error 3038](/dbms/troubleshooting/express-3038/) |
| Use cases by industry | [Manufacturing, finance, IT, energy, mobility and robotics](/dbms/cookbook/) |

## Corrections to watch for {#corrections-to-watch-for}

- Removed an extra line break in the decimal comma option for [CSV](/dbms/files/read/formats/csv/#example-9) and [TSV](/dbms/files/read/formats/tsv/#example-9). The two values sum to 3,234.75.
- Clarified the difference between [mounting a backup image](/dbms/operations/admin/backup-restore-mount/) and switching the connection to another logical database.
- Separated data verification from deletion in [Verify the installation](/dbms/operations/install/validation-checklist/) so that you remove only the practice table you created.
- The [function reference](/dbms/sql/functions/) combines runnable examples with the full syntax. Blocks containing `Mach>` are transcripts showing both input and output.
