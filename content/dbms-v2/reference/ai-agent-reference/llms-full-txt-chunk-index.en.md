---
type: dbms-v2
title: "Full text and per-page index"
weight: 130
toc: true
original: /dbms/reference/ai-agent-reference/llms-full-txt-chunk-index/
description: "Retrieve the text of the published unified manual together with the URL of each page."
nextstep: reference/ai-agent-reference/evidence-map
---

{{< dbms_since >}}

If your application searches the documentation to generate answers, store **the searchable text** together with **the source to show the user**. Use `llms-full.txt` to download everything at once, or use `markdown_url` in `llms-chunks.json` to fetch individual pages.

{{< v2-path "From documentation to answer" "Check language and versions" "Choose pages" "Store text and source" "Check the evidence" >}}

The language-specific files in this section cover the published unified manual. See the separate instructions for [checking only the English v2 manual](#review-search).

## Full text {#full-text}

| Language | Complete Markdown for the published unified manual |
|---|---|
| English | [llms-full.txt](https://docs.machbase.com/llms-full.txt) |
| Korean | [llms-full.txt](https://docs.machbase.com/kr/llms-full.txt) |
| Japanese | [llms-full.txt](https://docs.machbase.com/ja/llms-full.txt) |

A single file contains the public DBMS pages in navigation order. Each page starts with a marker such as `<!-- document: /dbms/.../ -->` followed by the title, language, HTML URL and page kind. The page’s Markdown body follows the metadata.

Use the marker and the metadata that follows to identify page boundaries. Horizontal rules (`---`) and heading markers (`#`) also occur in the body. Splitting on those alone can separate the preparation steps from the expected results of a procedure.

## JSON index {#json-index}

| Language | Page index for the published unified manual |
|---|---|
| English | [llms-chunks.json](https://docs.machbase.com/llms-chunks.json) |
| Korean | [llms-chunks.json](https://docs.machbase.com/kr/llms-chunks.json) |
| Japanese | [llms-chunks.json](https://docs.machbase.com/ja/llms-chunks.json) |

This file contains a JSON object. Check the top-level fields for schema version 1 first.

| Field | What to check when importing |
|---|---|
| `schema_version` | JSON schema version, currently `1` |
| `product` | `Machbase DBMS` |
| `manual_version` | Product versions covered by the unified manual. Check the page body for the first version that supports a feature. |
| `language` | `en`, `kr`, or `ja` |
| `document_count` | Compare with the actual length of the `documents` array. |
| `documents` | List of metadata records for published pages |

Each document record contains the following fields. The JSON file does not duplicate the page body.

| Document field | Use |
|---|---|
| `id` | Associate text and search results with the same page |
| `title`, `parent_url` | Distinguish similar titles by parent topic |
| `kind` | Distinguish a section (`section`) from an individual page (`page`) |
| `url` | URL users open in a browser to check a citation |
| `markdown_url` | URL the application uses to download one page’s content |
| `weight` | Navigation order in the manual, independent of search relevance |
| `last_modified` | Hint for finding changed pages. An empty string is valid. |

### Find the COPY page {#find-the-copy-page}

Save the English public index above as `llms-chunks.json`. The following Python example selects the COPY page from the local file and prints both URLs. You can run it without a network or database connection.

```python
import json
from pathlib import Path

index = json.loads(Path("llms-chunks.json").read_text(encoding="utf-8"))
if index["schema_version"] != 1 or index["language"] != "en":
    raise ValueError("Check the index format for the English unified manual.")
if len(index["documents"]) != index["document_count"]:
    raise ValueError("The document count does not match the index.")

key = "/dbms/reference/sql/syntax/copy-syntax"
doc = next((d for d in index["documents"] if d["id"] == key), None)
if doc is None:
    raise LookupError("Check the document ID and parent topic.")
print(doc["markdown_url"])
print(doc["url"])
```

```text
https://docs.machbase.com/dbms/reference/sql/syntax/copy-syntax.md
https://docs.machbase.com/dbms/reference/sql/syntax/copy-syntax/
```

Store the body fetched from the first URL and the second URL in one record. You can then link the answer to its source.

## Chunk boundaries {#chunk-boundaries}

Each entry in `llms-chunks.json` represents one public page. If you split a long page such as a function reference into smaller parts for search, keep the page `id` and add a section heading and chunk number to each part. For example, `COPY` import and export share a page but operate on different targets. Keep option tables, version details and exceptions with their section.

The published index and full text omit the site generation time. They also exclude Neo, the separately archived DBMS 8.5 manual, drafts and aliases for earlier URLs.

## Check search results in the English v2 manual {#review-search}

The [v2 search data](/dbms-v2/search.json) is an **array** for navigating the English v2 manual. Its structure differs from the object with a `documents` field that the Python example reads.

| Information you need | Where to find it in v2 |
|---|---|
| Result title and topic | The `title` and `path` fields in each entry |
| Why the page matched | Parts of `summary` and `text` that match the question |
| Original text and actual SQL | The v2 HTML page at `url` and its **View Markdown** option |

In v2 diagrams, syntax diagrams and exercises, the choices you make can change what appears on screen alongside the tables and code. Find the topic in the [manual map](/dbms-v2/reference/manual-map/), then check the web page’s input settings too. For public answers, get the citation URL separately from the [unified manual index](#json-index) and confirm that the page contains the information you intend to cite.
