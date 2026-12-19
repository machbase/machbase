---
type: dbms
title: Search LOG messages by word, pattern, or regex
weight: 110
toc: true
description: Compare SEARCH, ESEARCH, LIKE, and REGEXP with timeout, pretimeout, Korean text, and error codes.
nextstep: tables/log/index-performance
aliases:
  - /dbms/log-table-usage/text-search-keyword-index/
  - /dbms-9.0/log-table-usage/text-search-keyword-index/
---

{{< dbms_since "v8.5.0" >}}

Should `pretimeout marker` count as a `timeout` error? Message 3 contains the same characters,
but `pretimeout` is a separate word. Use the 8 examples below to choose the search expression that
matches your goal.

| Desired result | Predicate to use | Event ID |
|---|---|---|
| The word `timeout` | [SEARCH](#search-not) `'timeout'` | 1, 8 |
| Words starting with `time` | [ESEARCH](#esearch) `'time%'` | 1, 8 |
| `timeout` anywhere in the original text | [LIKE](#like-not) `'%TIMEOUT%'` | 1, 3, 8 |
| Check error code format and position | Match a prefix and digits with a [regular expression](#regex) | Inspect message 7 |

`SEARCH` and `ESEARCH` require a KEYWORD index. To find part of a Korean word, check the [default tokenization](#korean-tokenization-ref) too.

<a id="text-search"></a>
<a id="original-85-text-search"></a>
<a id="design-text-search"></a>

<a id="prepare-search-data-ref"></a>

## Prepare search data {#prepare-search-data}

```sql
CREATE LOG TABLE ch7_search (
    event_id INTEGER,
    message  TEXT
);
CREATE INDEX ch7_search_msg ON ch7_search(message) INDEX_TYPE KEYWORD;

INSERT INTO ch7_search VALUES (1, 'ERROR connection timeout');
INSERT INTO ch7_search VALUES (2, 'connection slowly refused');
INSERT INTO ch7_search VALUES (3, 'pretimeout marker');
INSERT INTO ch7_search VALUES (4, 'normal service');
INSERT INTO ch7_search VALUES (5, NULL);
INSERT INTO ch7_search VALUES (6, '대한민국 연결 오류');
INSERT INTO ch7_search VALUES (7, 'ERR-1001 network');
INSERT INTO ch7_search VALUES (8, 'timeout refused connection');

EXEC TABLE_FLUSH(ch7_search);
EXEC INDEX_FLUSH(ch7_search);
```

Sort by the sample `event_id` when comparing results. A LOG table’s VARCHAR columns support the
same KEYWORD search.

<a id="search-not"></a>
<a id="text-search-search-not"></a>

<a id="search-and-not-search-ref"></a>

## SEARCH and NOT SEARCH {#search-and-not-search}

```sql
SELECT event_id FROM ch7_search WHERE message SEARCH 'timeout' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message SEARCH 'connection refused' ORDER BY event_id;
SELECT event_id FROM ch7_search
 WHERE message SEARCH 'connection' AND message SEARCH 'refused'
 ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message NOT SEARCH 'timeout' ORDER BY event_id;
```

| Predicate | Selected event_id values | Reason |
|---|---|---|
| SEARCH 'timeout' | 1, 8 | pretimeout is a separate word |
| SEARCH 'connection refused' | 2, 8 | Both words are present |
| Combine two SEARCH conditions with AND | 2, 8 | Match both words in one message |
| NOT SEARCH 'timeout' | 2, 3, 4, 5, 6, 7 | Rows without a word match, including event 5 with a NULL message |

### When the search returns messages with no text {#when-the-search-returns-messages-with-no-text}

Event 5 has no stored message. `NOT SEARCH` includes this row. To keep **only rows with message text**,
exclude NULL explicitly.

```sql
SELECT event_id
FROM ch7_search
WHERE message IS NOT NULL AND message NOT SEARCH 'timeout'
ORDER BY event_id;
```

The result contains events **2, 3, 4, 6 and 7**. Event 3 remains because `pretimeout` and `timeout`
are different words.

| Exclusion predicate | Event 3 containing `pretimeout marker` | Event 5 with NULL | Result count |
|---|---|---|---:|
| `NOT SEARCH 'timeout'` | Included | Included | 6 |
| Combine `IS NOT NULL` and `NOT SEARCH` | Included | Excluded | 5 |
| [NOT LIKE](#like-not) `'%timeout%'` | Excluded | Excluded | 4 |
| [NOT REGEXP](#regex) `'timeout'` | Excluded | Excluded | 4 |

### Multiple words and case sensitivity {#multiple-words-and-case-sensitivity}

Multiword SEARCH allows different word orders and intervening words. Event 2 has another word between
the terms and event 8 reverses them. Both match. To run SEARCH on another column, create its corresponding index too.

Default tokenization normalizes ordinary ASCII words to lowercase. For example, `ERROR` in row 1
also matches `SEARCH 'error'`. Do not generalize this behavior to language-specific case handling
for all Unicode characters.

<a id="korean-tokenization-ref"></a>

### Korean tokenization {#korean-tokenization}

```sql
SELECT event_id FROM ch7_search WHERE message SEARCH '대한' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message SEARCH '연결' ORDER BY event_id;
```

Both queries select event 6. In the default mode, the Korean word `대한민국` is indexed as overlapping
2-grams such as `대한`, `한민` and `민국`. The search uses tokens without analyzing morphology or sentence
meaning. Test actual samples because spaces, punctuation, single characters and mixed Latin and
Korean text can affect token boundaries. Index options such as MODE can also change tokenization.

<a id="esearch"></a>
<a id="text-search-esearch"></a>

<a id="esearch-extended-search-ref"></a>

## ESEARCH extended search {#esearch-extended-search}

```sql
SELECT event_id FROM ch7_search WHERE message ESEARCH 'time%' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message ESEARCH '%time%' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message ESEARCH 'err%' ORDER BY event_id;
```

| Pattern | Selected event_id values | Meaning |
|---|---|---|
| time% | 1, 8 | Words starting with time |
| %time% | 1, 3, 8 | Words containing time |
| err% | 1, 7 | Words starting with err, such as error or err |

`time%` matches a word starting with time, so it misses time in the middle of a word. ESEARCH works
on tokens, while LIKE tests the original string. Avoid moving patterns that span spaces or punctuation
directly to ESEARCH. For complex filters, combine SEARCH and ESEARCH predicates. Use AND when all
conditions must match and OR when any one can match.

ESEARCH is case-insensitive for ASCII in the current comparison path. Broader keyword matches
increase search cost, so it is not always faster than LIKE. This example uses ASCII keyword
patterns.

`NOT ESEARCH` syntax is unsupported. Substituting `NOT SEARCH` or `NOT LIKE` changes the search
semantics. Redefine which rows to exclude and check NULL handling.

<a id="like-not"></a>
<a id="text-search-like-not"></a>

<a id="like-and-not-like-ref"></a>

## LIKE and NOT LIKE {#like-and-not-like}

```sql
SELECT event_id FROM ch7_search WHERE message LIKE '%TIMEOUT%' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message LIKE 'ERR-____' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message NOT LIKE '%timeout%' ORDER BY event_id;
```

The first query selects events 1, 3 and 8. The second returns 0 rows. The third selects 2, 4, 6
and 7. Event 7 has additional text after `ERR-1001`, so the entire message does not match `ERR-____`.
In these patterns, `%` represents zero or more characters and `_` represents one character. To
search for literal `%`, `_` or backslashes, also check the backslash escape rules.

LIKE is also case-insensitive for ASCII in the current comparison path. It does not use a KEYWORD
index, but other WHERE predicates or a time range can reduce the rows tested. It is therefore also
inaccurate to say that LIKE always scans the entire table.

<a id="regex"></a>
<a id="regexp-not"></a>
<a id="regex-regexp-not"></a>

<a id="regexp-and-regexp-like-ref"></a>

## REGEXP and REGEXP_LIKE {#regexp-and-regexp-like}

```sql
SELECT event_id FROM ch7_search
 WHERE message REGEXP '^ERR-[0-9]+'
 ORDER BY event_id;

SELECT event_id FROM ch7_search
 WHERE message NOT REGEXP 'timeout'
 ORDER BY event_id;
```

The first query selects event 7, and the second selects 2, 4, 6 and 7. REGEXP tests for a matching
substring. To anchor the pattern at the beginning or end of the string, specify `^` or `$`.

<a id="regexp-like"></a>
<a id="regex-regexp-like"></a>

Use `REGEXP_LIKE` for the function form. Its input currently must be VARCHAR, and its pattern and
options must be constant VARCHAR values. Passing the preceding TEXT column directly causes a type
error, so prepare a separate sample.

```sql
CREATE LOG TABLE ch7_regexp_fn (event_id INTEGER, message VARCHAR(200));
INSERT INTO ch7_regexp_fn VALUES (1, 'ERROR connection timeout');
INSERT INTO ch7_regexp_fn VALUES (5, NULL);

SELECT event_id,
       REGEXP_LIKE(message, 'error') AS case_sensitive,
       REGEXP_LIKE(message, 'error', 'i') AS case_insensitive
  FROM ch7_regexp_fn
 WHERE event_id IN (1, 5)
 ORDER BY event_id;
```

Event 1 returns 0 and 1. For event 5, the message is NULL and both results are NULL. Regular expressions
are case-sensitive by default. Use `i` to ignore case or `c` to request case-sensitive matching
explicitly.

Regular expressions are not processed directly by KEYWORD indexes. Time predicates or SEARCH can
narrow the candidates, but a regular expression cannot recover a row excluded by the preceding
predicate.

<a id="text-limitations-and-search-performance-ref"></a>

## TEXT limitations and search performance {#text-limitations-and-search-performance}

TEXT holds up to 64 MiB. Standard Edition supports ORDER BY and GROUP BY on the entire value. Sorting
and aggregating long messages needs resources, so keep device IDs, error codes and severity values
in separate columns as well. Compare performance on the same data after checking index presence,
build progress and the query range.

Window sort keys have separate restrictions.
[Partition by a TEXT value](/dbms/sql/syntax/window-function-over-syntax/#text-partition)

```sql
DROP TABLE ch7_regexp_fn;
DROP TABLE ch7_search;
```

If results differ from expectations, compare one original message with the pattern. First decide
whether you want a word or any matching part of the text.
