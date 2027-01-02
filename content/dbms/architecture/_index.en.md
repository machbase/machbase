---
type: dbms
title: Architecture
weight: 40
toc: true
description: Follow a single data point from the device to the operator’s screen and the report.
---

A database server’s **architecture** describes how its components accept requests, store data
and return results. A collector sends a new reading while a dashboard requests the past hour.
Both requests pass through connection and permission checks before taking different paths
through storage.

**Standard** handles requests in one server instance. In **Cluster**, several nodes share
request processing and storage. To diagnose latency, separate the time spent waiting at the
client from the time spent reading and computing on the server.

{{< dbms-figure "standard" >}}

## How a request travels through Machbase {#how-a-request-travels-through-machbase}

{{< dbms-cards >}}
architecture/standard|A single on-site server|Connections, SQL execution, and storage
architecture/cluster|Distributed deployment|What the Broker, Warehouse, Coordinator, Deployer, and Lookup nodes do
architecture/storage|Storage and execution plans|How blocks read, index choices, and sorting costs interact
architecture/visibility|Querying after a write|What sending, storing, reading, and committing a row mean
architecture/resources|Memory and disk|Plan for caching, sorting, retention, and backups.
architecture/recovery|Recovery options|Determine the possible data loss window and recovery point.
{{< /dbms-cards >}}

The diagrams show logical roles. Internal file names and processing order can change, so applications should rely on documented interfaces. See [Table types](/dbms/tables/) and [Feature support](/dbms/reference/support-scope-constraints/) for details.

## From local collection to central analysis {#site-to-center}

{{< dbms-figure "edge" >}}

## STAGE {#global-stage}

{{< dbms_since "v9.0.0" >}} Standard Edition

[Personal, Internal and External stages](/dbms/stage/) belong to the instance. Switching databases with USE preserves stage access. Check table privileges and direct DIRECTORY and ENDPOINT grants in the selected database.

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` refers to the **client** in [machsql PUT and GET](/dbms/reference/command-line-tools/machsql/#transfer-paths) and to the **server** in [ALTER STAGE … COPY FILE](/dbms/stage/file-actions/#paths).

[Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Native SDK transfers](/dbms/connect/stage-transfer/)
