---
type: docs
title: '20.8.9 sdk-api-selection-rules'
weight: 90
toc: true
aliases:
  - /dbms-9.0/reference/ai-agent-reference/sdk-api-selection-rules/
---

{{< dbms_since >}}

Check requirements and actual support instead of inferring features from an SDK name.

## Selection Order

1. Check language and standard interface requirements in [Choosing an Integration Method](/dbms/development-tools-integration/selection-integration-method/).
2. List requirements for Append, transactions, prepared statements, named binds, metadata, and AUTH KEY.
3. Check support and provenance in [SDK Support](/dbms/development-tools-integration/sdk-support-scope/).
4. Verify installation, connection options, type mappings, and error handling on the selected SDK page.

| Environment | Canonical Reference |
|------|------|
| C/C++ SQLCLI/ODBC | [SQLCLI and ODBC](/dbms/development-tools-integration/cli-odbc/) |
| Java | [JDBC](/dbms/development-tools-integration/jdbc/) |
| Python | [Python](/dbms/development-tools-integration/python/) |
| Node.js·TypeScript | [Node.js / TypeScript](/dbms/development-tools-integration/node-js-typescript/) |
| .NET | [.NET Connector](/dbms/development-tools-integration/net-connector/) |
| Go | [Go](/dbms/development-tools-integration/go/) |

Also check server/SDK version combinations in
[Compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/).

## Resolve ambiguous inputs

{{< dbms_since "v9.0.0" >}}

An ambiguous input is reported as UNKNOWN at prepare time. If it remains ambiguous at execution,
error 2851 can occur. Bind a typed NULL or specify the target with CAST.

[Type inference](../../../development-tools-integration/concepts-common/#bind90)
