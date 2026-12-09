---
type: docs
title: '19.8.7 terminology-disambiguation'
weight: 70
toc: true
aliases:
  - /dbms-8.9/reference/ai-agent-reference/terminology-disambiguation/
---

{{< dbms_since >}}

Verify user terminology in canonical Machbase documentation instead of assuming general database meanings.

| Term | Canonical Reference |
|------|-------------|
| TAG, LOG, LOOKUP, VOLATILE, TRANSACTION | [Core Concepts](/dbms/core-concepts/) and [Table Type Selection](/dbms/data-modeling-table-design/) |
| Append and SQL INSERT | [Common Integration Concepts](/dbms/development-tools-integration/concepts-common/) |
| ROLLUP | [Using ROLLUP](/dbms/tag-rollup-usage/) |
| BASETIME, BASE DISTANCE, SUMMARIZED | [TAG Structure and Schema](/dbms/tag-table-usage/table-structure-schema/) |
| AUTH KEY | [Authentication and AUTH KEY](/dbms/security-access-control/authentication-auth-key/) |
| Broker, Warehouse | [Edition and Cluster Concepts](/dbms/core-concepts/concepts-edition/) |
| database, owner, tablespace | [Multiple Database Operations](/dbms/operations-configuration-recovery/multi-database/) |

Preserve product object names and SQL keywords in responses. If the user's general term differs
from a Machbase object, clarify the distinction first.
