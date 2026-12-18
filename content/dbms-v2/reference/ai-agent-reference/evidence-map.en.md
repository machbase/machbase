---
type: dbms-v2
title: "Sources and verification"
weight: 60
toc: true
original: /dbms/reference/ai-agent-reference/evidence-map/
description: "Choose evidence appropriate to an installation procedure, a support claim, or an observed result."
nextstep: reference/ai-agent-reference/guide-agent
---

{{< dbms_since >}}

“I loaded three CSV rows and `COUNT(label)` returns 1. Did two rows fail to load?”

Start by comparing the number of rows loaded with the number containing a value. Under the [COUNT rules](/dbms-v2/sql/functions/count/), `COUNT(*)` counts all rows and `COUNT(label)` counts rows in which LABEL is not SQL NULL. The result for the same three rows depends on how the file was read.

## Verify an answer with the same file {#verify-an-answer-with-the-same-file}

{{< dbms_since "v9.0.0" >}}

The source in the [empty CSV field exercise](/dbms-v2/files/read/formats/csv/#empty-load) contains an unquoted empty field after a comma, a quoted empty field and a field containing `abc`, each on a separate row. Compare two ways of storing them in a new TRANSACTION table on 9.0 Standard.

| How LABEL is handled | `COUNT(*)` | `COUNT(label)` | Interpretation |
|---|---:|---:|---|
| Keep both empty fields as zero-length strings | 3 | 3 | Both fields contain actual values. |
| Convert empty fields to missing values with `null_values=""` and `allow_quoted_nulls=true` | 3 | 1 | Both fields are SQL NULL. The rows are still present. |

With LOG as the target, the result changes. Running `VALIDATE INSERT` from the same exercise on this source reports `EMPTY_UNSUPPORTED` for two rows. The passing row was **only validated**, so the number of rows stored is zero. See [Storage rules by table type](/dbms-v2/tables/transaction/table-structure-schema/#empty-values).

You now have enough evidence to interpret the counts. If `COUNT(*)=3` and `COUNT(label)=1`, two rows have NULL in LABEL. Check the actual SQL and the original file before attributing those values to input options.

## What evidence supports the answer? {#what-evidence-supports-the-answer}

| Claim Type | Preferred Evidence | What to compare in your environment |
|---|---|---|
| SQL syntax, functions and types | [SQL reference](/dbms-v2/sql/) | Actual column types, inputs and returned values |
| Edition, table and SDK support | [Support and restrictions](/dbms-v2/reference/support-scope-constraints/) and [SDK support matrix](/dbms-v2/connect/sdk-support-scope/) | Versions the server and application actually use |
| Configuration keys and defaults | [Configuration Reference](/dbms-v2/reference/configuration/) | Configuration file in the deployed package and settings in effect |
| System status columns | [System catalog](/dbms-v2/reference/system-catalog/) | Query time, node, session and column units |
| Command-line options | [Command-line tools](/dbms-v2/reference/command-line-tools/) | Executable path and `--help` output |
| Error meaning and remedy | [Error codes](/dbms-v2/reference/error-codes/) and [Troubleshooting](/dbms-v2/troubleshooting/) | Full error message, failing statement and processing stage |
| Operating procedures | [Operations and recovery](/dbms-v2/operations/admin/) | State before and after the operation and results of restore verification |

## Verification rules {#verification-rules}

- For **documented behavior**, state the version, edition and conditions that apply.
- For **observed results**, record the input source, target table, SQL and output. A small sample does not establish a general result or a performance guarantee.
- For **open questions**, list the missing information and what to check next. For example, if you have only the error number, ask first for the full error text.
- For **external citations**, use a [published manual URL](/dbms-v2/reference/ai-agent-reference/canonical-url-map/) that shows the applicable conditions.
