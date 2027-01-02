---
type: dbms
title: "System reference"
weight: 160
toc: true
description: "Look up configuration values, catalog entries, command-line options, and errors by the name or number you see in operation."
aliases:
  - /dbms-9.0/reference/
---

The **system reference** describes how to check server configuration, database objects and
current activity. A value in a configuration file can differ from the value the running server
is using.

When connection counts rise, inspect current sessions in `V$SESSION` and the active limit in
`V$PROPERTY`. Use the `M$` catalogs for table and index definitions and `machadmin` for server
status. If a command fails, look up the error number for causes and remedies.

{{< dbms-path "Check the connection limit" "Sessions · V$SESSION" "Limit · V$PROPERTY" "Compare configuration" "Verify changes" >}}

{{< dbms_since >}} Configuration settings, commands and catalogs include version history from 8.5 onward. Check when each entry first became available and whether support has ended.

{{< dbms-cards >}}
reference/configuration|Find a configuration key|Defaults, ranges and whether changes require a restart
reference/system-catalog|V$ and M$SYS|Status information, columns and the scope of each view
reference/command-line-tools|Command-line tools|Control the server, load files, run SQL and manage a cluster
reference/error-codes|Error numbers|Diagnosis by cause and messages by version
reference/sqlstate|SQLSTATE|Check the error state returned by the SDK
reference/support-scope-constraints|Editions and versions|Table support, behavior changes and migration paths
{{< /dbms-cards >}}

## If you only know the name {#if-you-only-know-the-name}

| What you have | Item to check |
|---|---|
| A configuration key such as `PORT_NO` | [Configuration reference](/dbms/reference/configuration/configuration/) → [Runtime changes](/dbms/operations/admin/alter-system/) |
| A view such as `V$INSERT_ERRORS` | [Virtual table details](/dbms/reference/system-catalog/virtual-table-full/#insert-errors) |
| Schema information such as `M$SYS_COLUMNS` | [Metadata tables](/dbms/reference/system-catalog/meta/) |
| `machadmin` | [Options and where to run each tool](/dbms/reference/command-line-tools/machadmin/) |
| A number prefixed with `ERR-` | [Troubleshooting by symptom](/dbms/troubleshooting/faq/) → [Error code reference](/dbms/reference/error-codes/) |
| SQL keywords such as `SELECT` or `COPY` | [Syntax diagrams](/dbms/sql/grammar/) and the [SQL syntax index](/dbms/sql/syntax/) |
| Function | [Function names and uses](/dbms/sql/functions/) → [Input data](/dbms/sql/functions/sample-data/) |
| An SDK method | [Integration by language](/dbms/connect/) |

<a id="sqlstate"></a>

{{< dbms_since "v9.0.0" >}} Different server error numbers can share a SQLSTATE.
For example, `21000` can indicate a single-row subquery error or a tie in a time series. Check [where the error occurred and its detailed code](/dbms/reference/error-codes/#sqlstate).

## Automation and documentation search {#automation-and-documentation-search}

See the [AI agent reference](/dbms/reference/ai-agent-reference/) for machine-readable files and version checks. Browse the [manual map](/dbms/reference/manual-map/) to explore the contents by topic.
