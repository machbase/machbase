---
type: dbms-v2
title: Releases and changes
weight: 170
toc: true
description: Find features available in 9.0, behavior changes to check on upgrade, and corrections to the manual.
---

## What changed? {#what-changed}

| What you need | Document |
|---|---|
| Capabilities in the new release | [What’s new in Machbase V9](/dbms-v2/whats-new/) |
| Behavior to check for each release | [Changes by release](/dbms-v2/release-notes/versions/) |
| Removed features, ignored settings, and migration options | [Version and Compatibility](/dbms-v2/reference/support-scope-constraints/compatibility-version/) |
| Corrections and new exercises | [Documentation changes](/dbms-v2/release-notes/documentation/) |

## How to read version badges {#how-to-read-version-badges}

A badge applies to the explanation closest to it. One page may include examples from several releases. A feature’s badge indicates its **first supported version** within the scope of this manual. Package distribution dates may differ.

| Badge | Meaning | Example |
|---|---|---|
| {{< dbms_since "v8.5.0" >}} | Includes features introduced before 8.5 | [TAG](/dbms-v2/tables/tag/) and [LOG](/dbms-v2/tables/log/) |
| {{< dbms_since "v8.7.0" >}} | Available from 8.7.0 | [Numeric arrays](/dbms-v2/sql/types/array/) and [auto-increment in LOOKUP and VOLATILE](/dbms-v2/sql/syntax/auto-increment-syntax/) |
| {{< dbms_since "v9.0.0" >}} | Available from 9.0.0 | [Query files directly](/dbms-v2/files/read/), [TEXT partition keys](/dbms-v2/sql/syntax/window-function-over-syntax/#text-partition), [extract images from MCAP](/dbms-v2/files/read/formats/mcap/#mcap-images) |
| {{< dbms_version_status "changed" "v9.0.0" >}} | The same feature now behaves differently | [Commit before DDL](/dbms-v2/tables/transaction/transaction/#ddl90) |
| {{< dbms_version_status "unsupported" "v8.7.0" >}} | First release without support | [Legacy DB HTTP/REST, WebAdmin, STREAM, Result Cache, and MachCLI](/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| {{< dbms_version_status "unsupported" "v9.0.0" >}} | First release without support | [Collector and legacy settings](/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

To identify the exact server release and edition, follow [Verify the installation](/dbms-v2/operations/install/validation-checklist/).
