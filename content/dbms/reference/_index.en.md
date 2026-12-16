---
type: docs
title: '20. Reference'
weight: 200
toc: true
aliases:
  - /dbms-9.0/reference/
---

{{< dbms_since >}}

A comprehensive reference for precise definitions of syntax, functions, configuration, and system catalogs.
For SDK/API documentation, see Chapter 15, Development and Application Integration. For concepts
and examples, see the relevant feature chapter.

## Contents

| Section | Description |
|------|------|
| [SQL Reference](./sql/) | SQL syntax, functions, data types, hints, and relative time expressions |
| [Configuration Reference](./configuration/) | machbase.conf properties and dynamically configurable properties |
| [Command-line Tools](./command-line-tools/) | Options for CLI tools such as machsql, machadmin, and machloader |
| [Development Tool Integration](../development-tools-integration/) | Go, Python, Java, and C client SDK/APIs (Chapter 15) |
| [System Catalog](./system-catalog/) | V$ and M$SYS views and column descriptions |
| [Error Codes](./error-codes/) | Error numbers, messages, causes, and corrective actions |
| [Support Scope and Constraints](./support-scope-constraints/) | Feature support by table type and known constraints |
| [AI Agent Reference](./ai-agent-reference/) | AI/RAG navigation guides, canonical maps, and LLM outputs |

## Finding Information

- **Check syntax** → [SQL Syntax Dictionary](./sql/syntax/)
- **Function arguments and return values** → [SQL Function Dictionary](./sql/functions/)
- **Data type ranges and defaults** → [Data Type Dictionary](./sql/types/)
- **Setting meanings and allowed ranges** → [Configuration Reference](./configuration/)
- **Diagnose error causes** → [Error Codes](./error-codes/)

> For behavior, selection criteria, and operational guidance, see the relevant feature chapter.

## SQLSTATE

{{< dbms_since "v9.0.0" >}}

Search the [complete SQLSTATE mapping](./sqlstate/) by number or symbol. [Locate an error](./error-codes/#sqlstate)
