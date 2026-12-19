---
type: dbms
title: SEARCH, ESEARCH, LIKE, and REGEXP
weight: 50
toc: true
description: Compare log matches for the word timeout, part of a word, and a pattern in the original message.
aliases:
  - /dbms/reference/sql/syntax/search-esearch-regexp-syntax/
  - /dbms-9.0/reference/sql/syntax/search-esearch-regexp-syntax/
---

{{< dbms_since >}}

If you search for `timeout` but also find `pretimeout`, check what the operator compares. In this exercise, row 1 contains `ERROR timeout occurred`, row 2 contains `pretimeout normal`, and row 3 contains NULL.

| Predicate | What is compared | Selected IDs |
|---|---|---|
| `SEARCH 'timeout'` | Whole indexed word | 1 |
| `ESEARCH 'time%'` | Beginning of an indexed word | 1 |
| `ESEARCH '%time%'` | Part of an indexed word | 1, 2 |
| `LIKE '%TIMEOUT%'` | Substring of the original text | 1, 2 |
| `REGEXP '^ERROR.*timeout'` | Start of the text and the pattern that follows | 1 |
| `NOT SEARCH 'timeout'` | Rows without that word in the KEYWORD index | 2 and 3, including NULL |

To rank results by relevance on a TRANSACTION table in Standard Edition, use [TEXT_SEARCH and BM25](/dbms/sql/syntax/search-syntax/).

## SEARCH {#search}

```text
column_name SEARCH 'search_term'
column_name NOT SEARCH 'search_term'
```

A LOG table needs a KEYWORD index on the VARCHAR or TEXT column. Multiple words use AND semantics without requiring a particular order or adjacency. In the default mode, ordinary ASCII words are converted to lowercase and Korean text uses 2-grams. This does not guarantee morphological analysis or Unicode case handling for every language.

The following standalone exercise table is used throughout this page.

```sql
CREATE LOG TABLE ch7_ref_search (
    event_id INTEGER,
    message  VARCHAR(200),
    detail   VARCHAR(200)
);
CREATE INDEX ch7_ref_msg ON ch7_ref_search(message) INDEX_TYPE KEYWORD;
CREATE INDEX ch7_ref_detail ON ch7_ref_search(detail) INDEX_TYPE KEYWORD;
INSERT INTO ch7_ref_search VALUES (1, 'ERROR timeout occurred', 'connection reset');
INSERT INTO ch7_ref_search VALUES (2, 'pretimeout normal', 'port 8080');
INSERT INTO ch7_ref_search VALUES (3, NULL, NULL);
EXEC TABLE_FLUSH(ch7_ref_search);
EXEC INDEX_FLUSH(ch7_ref_search);

SELECT event_id FROM ch7_ref_search WHERE message SEARCH 'timeout' ORDER BY event_id;
SELECT event_id FROM ch7_ref_search
 WHERE message SEARCH 'error' AND detail SEARCH 'reset'
 ORDER BY event_id;
SELECT event_id FROM ch7_ref_search WHERE message NOT SEARCH 'timeout' ORDER BY event_id;
```

The first two queries select row 1. The last selects rows 2 and 3. In the 9.0 LOG example above, `NOT SEARCH` **includes row 3, whose message is NULL**. Add `message IS NOT NULL` to exclude rows without a message. For searches across several columns, provide the required index on each target column.

## ESEARCH {#esearch}

```text
column_name ESEARCH 'pattern%'
column_name ESEARCH '%pattern%'
```

Applies patterns to indexed words. `pattern%` matches a word prefix. `%pattern%` matches a substring within a word.
Do not interpret `%` as freely crossing word boundaries in the original text.
The following examples use ASCII keyword patterns.

```sql
SELECT event_id FROM ch7_ref_search WHERE message ESEARCH 'time%' ORDER BY event_id;
SELECT event_id FROM ch7_ref_search WHERE message ESEARCH '%time%' ORDER BY event_id;
```

Results are row 1 and rows 1/2, respectively.
Current ESEARCH ASCII pattern comparison is case-insensitive.
It does not fully replace original-text LIKE. Cost depends on the tokens and rows matching the pattern.

`NOT ESEARCH` is unsupported.
Replacing it with NOT SEARCH or NOT LIKE can change excluded rows. Check results and NULL handling.

## Comparison with LIKE {#comparison-with-like}

```sql
SELECT event_id FROM ch7_ref_search WHERE message LIKE '%TIMEOUT%' ORDER BY event_id;
SELECT event_id FROM ch7_ref_search WHERE message NOT LIKE '%timeout%' ORDER BY event_id;
```

The first query returns rows 1 and 2, and the second returns no rows. NOT LIKE also excludes NULL rows. LIKE currently ignores case in ASCII comparisons. `%` matches zero or more characters and `_` matches one.

LIKE itself does not use KEYWORD indexes.
This does not necessarily mean a full table scan.
Time predicates or other index predicates may restrict target rows first.

## REGEXP {#regexp}

```text
column_name REGEXP 'pattern'
column_name NOT REGEXP 'pattern'
```

Tests for a substring matching the regular expression. Matching is case-sensitive by default.
Use `^` and `$` to anchor the start and end.

```sql
SELECT event_id FROM ch7_ref_search
 WHERE message REGEXP '^ERROR.*timeout'
 ORDER BY event_id;
SELECT event_id FROM ch7_ref_search
 WHERE message NOT REGEXP 'timeout'
 ORDER BY event_id;
```

The first query selects row 1. The second returns no rows. REGEXP does not directly use the KEYWORD index. Before narrowing candidates with SEARCH, check that its condition will retain every match you need.

### REGEXP as a function {#regexp-as-a-function}

REGEXP also works in scalar expressions. Omit `FROM` when comparing constants alone. The earlier `FROM dual` example requires a `dual` table you created with one row.

```sql
SELECT 'abcde' REGEXP 'a[bcd]{1,10}e';
```

The result is true, displayed as `true` in 9.0. The `REGEXP_LIKE` function also accepts comparison options. Its input currently must be VARCHAR and the pattern and options must be constant VARCHAR values. The REGEXP operator also accepts TEXT columns, so check the type rules for the form you use.

```sql
SELECT event_id,
       REGEXP_LIKE(message, 'error') AS case_sensitive,
       REGEXP_LIKE(message, 'error', 'i') AS case_insensitive
  FROM ch7_ref_search
 WHERE event_id IN (1, 3)
 ORDER BY event_id;
```

Row 1 gives `false` and `true`. Row 3 gives NULL in both columns. Tools that display Boolean values numerically show 0 and 1 for row 1. Use `i` for case-insensitive comparisons and `c` for case-sensitive comparisons. The default is case-sensitive.

<a id="choose-predicates-and-clean-up-ref"></a>

## Choose predicates and clean up {#choose-predicates-and-clean-up}

| Goal | Selection criterion |
|---|---|
| Test for a word | SEARCH |
| Prefix/substring patterns within indexed words | ESEARCH |
| Substring patterns in original text | LIKE |
| Original-text format, position, or complex patterns | REGEXP/REGEXP_LIKE |

Check both index existence and build completion. Compare results for the same data and time range. After the exercise, remove only the tables you created on this page.

```sql
DROP TABLE ch7_ref_search;
```

## Related documentation {#related-documentation}

- [Text Search Exercise](/dbms/tables/log/text-search-keyword-index/) — Multiple words, Korean text, NULLs, and TEXT constraints
- [INDEX Syntax](/dbms/sql/syntax/index-syntax/) — KEYWORD index creation
