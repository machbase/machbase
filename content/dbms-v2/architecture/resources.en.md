---
type: dbms-v2
toc: true
title: Size memory and disk space for an edge server
weight: 50
description: Estimate space separately for raw data, indexes, temporary work files, and backups.
---

## Estimate raw data volume first {#estimate-raw-data-volume-first}

At one reading per second from each of 100 sensors running continuously, the daily input is `100 × 86,400 = 8,640,000` rows. Over 30 days that is 259,200,000 rows. These counts describe input volume. Disk use after compression depends on the value distribution and table layout.

| Resource | Planning considerations |
|---|---|
| Data and indexes | Measure daily growth with representative data. Adjust for retention and new devices. |
| Memory | Ingestion buffers, caches, concurrent sorts, joins, and vector searches |
| Temporary files | Downloads and conversions during direct queries, plus the export path |
| Restore space | Room for source data, the backup chain, and a separate test restore home |

## Three ways to count storage {#three-ways-to-count-storage}

1. The operating system reports allocated and free space on the file system.
2. [V$STORAGE](/dbms-v2/reference/system-catalog/virtual-table-full/#vstorage) breaks down storage by component.
3. [Express](/dbms-v2/operations/license/) sums the logical sizes of regular files under the DBS path.

A deleted row count does not tell you how much disk space you recovered. Distinguish files that shrink from space the database can reuse. Check [storage usage](/dbms-v2/operations/tuning/tuning-storage-cluster/) and review [memory tuning](/dbms-v2/operations/tuning/cache-tuning-memory/) for cache and SQL memory limits.
