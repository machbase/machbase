---
type: dbms-v2
title: "Canonical documentation URLs by task"
weight: 20
toc: true
original: /dbms/reference/ai-agent-reference/canonical-url-map/
description: "Check page titles and base URLs to keep paths for the original manual and the v2 review edition separate."
nextstep: reference/ai-agent-reference/llms-txt
---

{{< dbms_since >}}

To share something you read in v2, find **the same topic in the published unified manual** below. The first column opens the current English v2 page. The last column gives the path in the published manual. Before publishing or citing a link, check the `url` field in the [page index](/dbms-v2/reference/ai-agent-reference/llms-full-txt-chunk-index/#json-index) for the intended language.

For example, the two paths for COPY serve different purposes.

| Purpose | Address |
|---|---|
| Read and compare in v2 | [COPY syntax](/dbms-v2/sql/syntax/copy-syntax/) |
| Cite the published unified manual | `https://docs.machbase.com/dbms/reference/sql/syntax/copy-syntax/` |

Removing only `-v2` from the v2 path leaves out `reference`, so it will not lead to the original page. If the top of a page offers **Compare with original**, open it and compare the content and applicable versions. New exercises may have no single corresponding page. In that case, find the feature in the [manual map](/dbms-v2/reference/manual-map/) and cite the published page only for what it actually documents.

## Getting started and concepts {#getting-started-and-concepts}

| Read in v2 | Example question | Path in the published unified manual |
|---|---|---|
| [DBMS manual](/dbms-v2/) | Where do I start with the server user guide? | `/dbms/` |
| [Getting started](/dbms-v2/getting-started/) | Can I run my first query without changing connections? | `/dbms/getting-started/` |
| [Core concepts](/dbms-v2/concepts/) | How do the editions and node roles differ? | `/dbms/core-concepts/` |
| [Installation and upgrades](/dbms-v2/operations/install/) | What do I keep when migrating existing data? | `/dbms/installation-deployment-upgrade/` |
| [Choose a Table Type](/dbms-v2/schema-design/) | Where should I store equipment history and reference values separately? | `/dbms/data-modeling-table-design/` |

## Tables and analytics {#tables-and-analytics}

| Read in v2 | Example question | Path in the published unified manual |
|---|---|---|
| [TAG](/dbms-v2/tables/tag/) | How do I separate measurements from device attributes? | `/dbms/tag-table-usage/` |
| [ROLLUP](/dbms-v2/tables/rollup/) | How do I recalculate aggregates after correcting past data? | `/dbms/tag-rollup-usage/` |
| [LOG](/dbms-v2/tables/log/) | How do I check when the server received a row? | `/dbms/log-table-usage/` |
| [TRANSACTION](/dbms-v2/tables/transaction/) | How do I roll back changes to two rows together? | `/dbms/rdb-table-usage/` |
| [LOOKUP](/dbms-v2/tables/lookup/) | How do I look up reference values by device code? | `/dbms/lookup-table-usage/` |
| [DFQ](/dbms-v2/files/read/) | How do I inspect a file before loading it? | `/dbms/dfq/` |
| [DFE](/dbms-v2/files/export/) | How do I save query results to a new file? | `/dbms/dfe/` |
| [COPY](/dbms-v2/sql/syntax/copy-syntax/) | How does selecting input columns differ from mapping them by name? | `/dbms/reference/sql/syntax/copy-syntax/` |
| [VOLATILE](/dbms-v2/tables/volatile/) | Where do I keep values I can reload after a restart? | `/dbms/volatile-table-usage/` |

<a id="development-operations-and-reference-ref"></a>

## Development, operations, and reference {#development-operations-and-reference}

| Read in v2 | Example question | Path in the published unified manual |
|---|---|---|
| [SDK/API](/dbms-v2/connect/) | How do I fetch results with a driver? | `/dbms/development-tools-integration/` |
| [Performance](/dbms-v2/operations/tuning/) | How do I compare two runs under the same conditions? | `/dbms/performance-tuning/` |
| [Operations and recovery](/dbms-v2/operations/admin/) | Which server should I restore the backup on? | `/dbms/operations-configuration-recovery/` |
| [Security](/dbms-v2/operations/security/) | Which file and table privileges do I need? | `/dbms/security-access-control/` |
| [Troubleshooting](/dbms-v2/troubleshooting/) | What should I check first after reading an error? | `/dbms/troubleshooting/` |
| [SQL](/dbms-v2/sql/) | Which clauses and arguments can I use? | `/dbms/reference/sql/` |
| [Configuration](/dbms-v2/reference/configuration/) | When does a setting take effect? | `/dbms/reference/configuration/` |
| [System catalog](/dbms-v2/reference/system-catalog/) | Where do I find current connections and table status? | `/dbms/reference/system-catalog/` |
| [Support and restrictions](/dbms-v2/reference/support-scope-constraints/) | Which behaviors differ by edition? | `/dbms/reference/support-scope-constraints/` |
| [Error codes](/dbms-v2/reference/error-codes/) | What exactly does the error number mean? | `/dbms/reference/error-codes/` |

## Machine-readable URLs {#machine-readable-urls}

The paths below are relative to the public site at `https://docs.machbase.com`. Use them to find the published unified manual in each language.

| Output | Korean | English | Japanese |
|---|---|---|---|
| Main table of contents | `/kr/llms.txt` | `/llms.txt` | `/ja/llms.txt` |
| Full text | `/kr/llms-full.txt` | `/llms-full.txt` | `/ja/llms-full.txt` |
| Page index | `/kr/llms-chunks.json` | `/llms-chunks.json` | `/ja/llms-chunks.json` |

To search the current English v2 manual, use the [v2 search data](/dbms-v2/search.json). The `url` in each array entry opens a v2 page. Keep it separate from the URL you cite for the published unified manual. See also [Opening a page as Markdown](/dbms-v2/reference/ai-agent-reference/llms-txt/#usage).
