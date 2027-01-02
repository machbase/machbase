---
type: dbms
title: "Canonical documentation URLs by task"
weight: 20
toc: true
description: "Find the page that answers a question and get its HTML and Markdown URLs."
nextstep: reference/ai-agent-reference/llms-txt
aliases:
  - /dbms-9.0/reference/ai-agent-reference/canonical-url-map/
---

{{< dbms_since >}}

Share the **HTML URL** with a reader. Use the **Markdown URL** to load a page into a search application.
The [page index](/dbms/reference/ai-agent-reference/llms-full-txt-chunk-index/#json-index) lists these URLs as `url` and `markdown_url` for each language.

For example, an answer about [COPY syntax](/dbms/sql/syntax/copy-syntax/) uses two links to the same page.

| Purpose | URL |
|---|---|
| Give readers the syntax and examples | `https://docs.machbase.com/dbms/sql/syntax/copy-syntax/` |
| Load the page text into a search application | `https://docs.machbase.com/dbms/sql/syntax/copy-syntax.md` |

Select a topic in the tables below to open the page.
If you have a chapter number from an earlier manual, look it up in the [manual map](/dbms/reference/manual-map/).

## Getting started and concepts {#getting-started-and-concepts}

| Topic | Example question | Page path |
|---|---|---|
| [DBMS manual](/dbms/) | Where do I start with the server user guide? | `/dbms/` |
| [Getting started](/dbms/getting-started/) | Can I run my first query without changing connections? | `/dbms/getting-started/` |
| [Core concepts](/dbms/concepts/) | How do the editions and node roles differ? | `/dbms/concepts/` |
| [Installation and upgrades](/dbms/operations/install/) | What do I keep when migrating existing data? | `/dbms/operations/install/` |
| [Choose a Table Type](/dbms/schema-design/) | Where should I store equipment history and reference values separately? | `/dbms/schema-design/` |

## Tables and analytics {#tables-and-analytics}

| Topic | Example question | Page path |
|---|---|---|
| [TAG](/dbms/tables/tag/) | How do I separate measurements from device attributes? | `/dbms/tables/tag/` |
| [ROLLUP](/dbms/tables/rollup/) | How do I recalculate aggregates after correcting past data? | `/dbms/tables/rollup/` |
| [LOG](/dbms/tables/log/) | How do I check when the server received a row? | `/dbms/tables/log/` |
| [TRANSACTION](/dbms/tables/transaction/) | How do I roll back changes to two rows together? | `/dbms/tables/transaction/` |
| [LOOKUP](/dbms/tables/lookup/) | How do I look up reference values by device code? | `/dbms/tables/lookup/` |
| [STAGE](/dbms/stage/) | How do I copy or move a shared file? | `/dbms/stage/` |
| [BACKUP](/dbms/backup/) | Which scope supports restore or mounting? | `/dbms/backup/` |
| [USER](/dbms/stage/personal/) | Where can I store my own files? | `/dbms/stage/personal/` |
| [Internal](/dbms/stage/internal/) | How can a regular user share files? | `/dbms/stage/internal/` |
| [DFQ](/dbms/files/read/) | How do I inspect a file before loading it? | `/dbms/files/read/` |
| [DFE](/dbms/files/export/) | How do I save query results to a new file? | `/dbms/files/export/` |
| [COPY](/dbms/sql/syntax/copy-syntax/) | How does selecting input columns differ from mapping them by name? | `/dbms/sql/syntax/copy-syntax/` |
| [VOLATILE](/dbms/tables/volatile/) | Where do I keep values I can reload after a restart? | `/dbms/tables/volatile/` |

<a id="development-operations-and-reference-ref"></a>

## Development, operations, and reference {#development-operations-and-reference}

| Topic | Example question | Page path |
|---|---|---|
| [SDK/API](/dbms/connect/) | How do I fetch results with a driver? | `/dbms/connect/` |
| [Performance](/dbms/operations/tuning/) | How do I compare two runs under the same conditions? | `/dbms/operations/tuning/` |
| [Operations and recovery](/dbms/operations/admin/) | Which server should I restore the backup on? | `/dbms/operations/admin/` |
| [Security](/dbms/operations/security/) | Which file and table privileges do I need? | `/dbms/operations/security/` |
| [Troubleshooting](/dbms/troubleshooting/) | What should I check first after reading an error? | `/dbms/troubleshooting/` |
| [SQL](/dbms/sql/) | Which clauses and arguments can I use? | `/dbms/sql/` |
| [Configuration](/dbms/reference/configuration/) | When does a setting take effect? | `/dbms/reference/configuration/` |
| [System catalog](/dbms/reference/system-catalog/) | Where do I find current connections and table status? | `/dbms/reference/system-catalog/` |
| [Support and restrictions](/dbms/reference/support-scope-constraints/) | Which behaviors differ by edition? | `/dbms/reference/support-scope-constraints/` |
| [Error codes](/dbms/reference/error-codes/) | What exactly does the error number mean? | `/dbms/reference/error-codes/` |

## Machine-readable URLs {#machine-readable-urls}

The paths below are relative to the public site at `https://docs.machbase.com`. Use them to find the published unified manual in each language.

| Output | Korean | English | Japanese |
|---|---|---|---|
| Main table of contents | `/kr/llms.txt` | `/llms.txt` | `/ja/llms.txt` |
| Full text | `/kr/llms-full.txt` | `/llms-full.txt` | `/ja/llms-full.txt` |
| Page index | `/kr/llms-chunks.json` | `/llms-chunks.json` | `/ja/llms-chunks.json` |

Use the [search index](/dbms/search.json) to find relevant pages in the current language. Check the page title and version before citing it. See [how to open a page as Markdown](/dbms/reference/ai-agent-reference/llms-txt/#usage).
