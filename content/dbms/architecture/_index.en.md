---
type: dbms
title: Architecture
weight: 40
toc: true
description: Follow a single data point from the device to the operator’s screen and the report.
---

{{< dbms-figure "edge" >}}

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
