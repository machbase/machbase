---
type: dbms-v2
title: "llms.txt and individual Markdown pages"
weight: 120
toc: true
original: /dbms/reference/ai-agent-reference/llms-txt/
description: "Distinguish the published documentation from the v2 review edition and send the model only the material it needs."
nextstep: reference/ai-agent-reference/llms-full-txt-chunk-index
---

{{< dbms_since >}}

If your question is about a function or an error code on a single page, use **View Markdown** to share that page’s text. If you have not found the relevant page yet, start with `llms.txt`. This UTF-8 text file lists the main topics in the published unified DBMS manual.

| Task | Resource |
|---|---|
| Find a starting topic in the public manual | [llms.txt by language](#url) |
| Share the arguments and exceptions for one feature | A single page’s Markdown and the applicable version |
| Import multiple pages into a search application | [Full text and the page index](/dbms-v2/reference/ai-agent-reference/llms-full-txt-chunk-index/) |
| Check an answer against the current English v2 manual | Search on this page and use the [v2 search data](/dbms-v2/search.json) |

## URL {#url}

These three URLs provide the table of contents for the **published unified DBMS manual**.

| Language | Published file | Address |
|---|---|---|
| English | [English contents](https://docs.machbase.com/llms.txt) | `https://docs.machbase.com/llms.txt` |
| Korean | [Korean contents](https://docs.machbase.com/kr/llms.txt) | `https://docs.machbase.com/kr/llms.txt` |
| Japanese | [Japanese contents](https://docs.machbase.com/ja/llms.txt) | `https://docs.machbase.com/ja/llms.txt` |

Each file points to the published unified manual in its language. It excludes Machbase Neo, the separately archived DBMS 8.5 manual, drafts and aliases for previous URLs. For feature history from 8.5 onward, see the relevant feature pages in the unified manual.

To find English v2 content, use the **dedicated search** at `/dbms-v2/`. General site search and the three tables of contents above exclude v2.

## Contents {#contents}

The table of contents gives the product, versions covered by the manual and primary URLs for topics such as SQL syntax, SDKs, operations, support, error codes and AI agent reference material. The start of the file also lists URLs for the full text and the page index. Open the relevant page for details of SQL options or support in a particular edition.

## Usage {#usage}

### Share a single page from this manual {#share-a-single-page-from-this-manual}

1. Enter `COPY` in v2 search and open [COPY FROM FILE and COPY TO FILE](/dbms-v2/sql/syntax/copy-syntax/).
2. Select **View Markdown**. The [Markdown for this page](/dbms-v2/sql/syntax/copy-syntax.md) includes the text and code. Use the HTML page as well for interactive syntax diagrams and results.
3. Choose the sections and tables you need. State your edition, the file to read and your expected result.

> I want to load a CSV file into a table in Machbase 9.0 Standard.
> The source header and target columns are in different orders. Using this page, explain how to map the input by column name
> and, separately, how to validate the data before writing any rows.

See also [Mapping by column order and name](/dbms-v2/sql/syntax/validate/#mapping). Check the number of rows that passed validation separately from the number actually stored.

### Select a published page from an application {#select-a-published-page-from-an-application}

1. Find the language and topic you need in `llms.txt`.
2. In `llms-chunks.json` for that language, compare the page title and parent URL.
3. Use `markdown_url` to read the text and `url` for the link users follow to the source.

The example shows the URL structure of the English published unified manual. Your program can handle both forms by using each page’s `markdown_url` directly.

| Kind | Published HTML path | Published Markdown path |
|---|---|---|
| Section | `/dbms/getting-started/` | `/dbms/getting-started/index.md` |
| Individual page | `/dbms/getting-started/choose-next-doc/` | `/dbms/getting-started/choose-next-doc.md` |

English page URLs have no language prefix, as in `/dbms/getting-started/choose-next-doc.md`. Before sharing a v2 navigation link externally, use the [public URLs by task](/dbms-v2/reference/ai-agent-reference/canonical-url-map/) to check the corresponding original page and its contents.
