---
type: dbms-v2
title: "System reference"
weight: 160
toc: true
original: /dbms/reference/
description: "Look up configuration values, catalog entries, command-line options, and errors by the name or number you see in operation."
---

{{< dbms_since >}} Configuration settings, commands and catalogs include version history from 8.5 onward. Check when each entry first became available and whether support has ended.

{{< v2-cards >}}
reference/configuration|Find a configuration key|Defaults, ranges and whether changes require a restart
reference/system-catalog|V$ and M$SYS|Status information, columns and the scope of each view
reference/command-line-tools|Command-line tools|Control the server, load files, run SQL and manage a cluster
reference/error-codes|Error numbers|Diagnosis by cause and messages by version
reference/sqlstate|SQLSTATE|Check the error state returned by the SDK
reference/support-scope-constraints|Editions and versions|Table support, behavior changes and migration paths
{{< /v2-cards >}}

## If you only know the name {#if-you-only-know-the-name}

| What you have | Item to check |
|---|---|
| A configuration key such as `PORT_NO` | [Configuration reference](/dbms-v2/reference/configuration/configuration/) → [Runtime changes](/dbms-v2/operations/admin/alter-system/) |
| A view such as `V$INSERT_ERRORS` | [Virtual table details](/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors) |
| Schema information such as `M$SYS_COLUMNS` | [Metadata tables](/dbms-v2/reference/system-catalog/meta/) |
| `machadmin` | [Options and where to run each tool](/dbms-v2/reference/command-line-tools/machadmin/) |
| A number prefixed with `ERR-` | [Troubleshooting by symptom](/dbms-v2/troubleshooting/faq/) → [Error code reference](/dbms-v2/reference/error-codes/) |
| SQL keywords such as `SELECT` or `COPY` | [Syntax diagrams](/dbms-v2/sql/grammar/) and the [SQL syntax index](/dbms-v2/sql/syntax/) |
| Function | [Function names and uses](/dbms-v2/sql/functions/) → [Input data](/dbms-v2/sql/functions/sample-data/) |
| An SDK method | [Integration by language](/dbms-v2/connect/) |

{{< dbms_since "v9.0.0" >}} Different server error numbers can share a SQLSTATE.
For example, `21000` can indicate a single-row subquery error or a tie in a time series. Check [where the error occurred and its detailed code](/dbms-v2/reference/error-codes/#sqlstate).

## Automation and documentation search {#automation-and-documentation-search}

See the [AI agent reference](/dbms-v2/reference/ai-agent-reference/) for machine-readable files and version checks. Browse the [manual map](/dbms-v2/reference/manual-map/) to explore the contents by topic.
