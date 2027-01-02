---
type: dbms
title: Releases and changes
weight: 170
toc: true
description: Find features available in 9.0, behavior changes to check on upgrade, and corrections to the manual.
---

A **release** is a version of the product distributed at a particular time. Its **change
history** records new features and changes to existing commands and settings. The same SQL may
behave differently across server and driver versions.

For an upgrade, review the changes between the installed and target versions in order. For
example, unchanged backup syntax does not guarantee that an older image can be restored.
Distinguish the date an example was documented from the first release to support the feature.

## What changed? {#what-changed}

| What you need | Document |
|---|---|
| Capabilities in the new release | [What’s new in Machbase V9](/dbms/whats-new/) |
| Behavior to check for each release | [Changes by release](/dbms/release-notes/versions/) |
| Removed features, ignored settings, and migration options | [Version and Compatibility](/dbms/reference/support-scope-constraints/compatibility-version/) |
| Corrections and new exercises | [Documentation changes](/dbms/release-notes/documentation/) |

## How to read version badges {#how-to-read-version-badges}

A badge applies to the explanation closest to it. One page may include examples from several releases. A feature’s badge indicates its **first supported version** within the scope of this manual. Package distribution dates may differ.

| Badge | Meaning | Example |
|---|---|---|
| {{< dbms_since "v8.5.0" >}} | Includes features introduced before 8.5 | [TAG](/dbms/tables/tag/) and [LOG](/dbms/tables/log/) |
| {{< dbms_since "v8.7.0" >}} | Available from 8.7.0 | [Numeric arrays](/dbms/sql/types/array/) and [auto-increment in LOOKUP and VOLATILE](/dbms/sql/syntax/auto-increment-syntax/) |
| {{< dbms_since "v9.0.0" >}} | Available from 9.0.0 | [Query files directly](/dbms/files/read/), [TEXT partition keys](/dbms/sql/syntax/window-function-over-syntax/#text-partition), [extract images from MCAP](/dbms/files/read/formats/mcap/#mcap-images) |
| {{< dbms_version_status "changed" "v9.0.0" >}} | The same feature now behaves differently | [Commit before DDL](/dbms/tables/transaction/transaction/#ddl90) |
| {{< dbms_version_status "unsupported" "v8.7.0" >}} | First release without support | [Legacy DB HTTP/REST, WebAdmin, STREAM, Result Cache, and MachCLI](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| {{< dbms_version_status "unsupported" "v9.0.0" >}} | First release without support | [Collector and legacy settings](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

To identify the exact server release and edition, follow [Verify the installation](/dbms/operations/install/validation-checklist/).

## One release number for Neo and DBMS {#neo}

Machbase 9.0 uses the same release number for Neo and DBMS.
This guide covers SQL, storage, operations and recovery on a standalone DBMS.
See [Neo releases](/neo/releases/#release-90) for HTTP and MQTT ingestion, TQL and the web UI.
Available features depend on the product configuration and edition.
