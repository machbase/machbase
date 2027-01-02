---
type: dbms
title: Find a function
weight: 30
toc: true
description: Search by function name or task, then run a short query to compare the input and result types.
aliases:
  - /dbms/reference/sql/functions/
  - /dbms-9.0/reference/sql/functions/
---

{{< dbms_since >}}

A **SQL function** computes a result from its inputs. `ABS` returns the absolute value for each
row, while `AVG` computes a mean across rows. Check the accepted types, handling of NULL and
whether the result is per row or per group.

Select a function to see sample input, SQL, and the result type. **9.0 Standard** identifies the environment for the opening example. The version labels in the syntax reference show when a feature first appeared or changed. Set up the [shared sample data](/dbms/sql/functions/sample-data/) once to compare aggregate and window functions.

{{< dbms-finder >}}

## Browse by name {#by-name}

### JSON {#json}

[JSON_REMOVE](/dbms/sql/functions/json-remove/) · [JSON_SET](/dbms/sql/functions/json-set/) · [JSON_SET_JSON](/dbms/sql/functions/json-set-json/)

### Dates and times {#dates-and-times}

[ADD_TIME](/dbms/sql/functions/add-time/) · [DATE_BIN](/dbms/sql/functions/date-bin/) · [DATE_TRUNC](/dbms/sql/functions/date-trunc/) · [DAY](/dbms/sql/functions/day/) · [DAYOFWEEK](/dbms/sql/functions/dayofweek/) · [FROM_TIMESTAMP](/dbms/sql/functions/from-timestamp/) · [FROM_UNIXTIME](/dbms/sql/functions/from-unixtime/) · [MONTH](/dbms/sql/functions/month/) · [NOW](/dbms/sql/functions/now/) · [SYSDATE](/dbms/sql/functions/sysdate/) · [TO_DATE](/dbms/sql/functions/to-date/) · [TO_DATE_SAFE](/dbms/sql/functions/to-date-safe/) · [TO_TIMESTAMP](/dbms/sql/functions/to-timestamp/) · [UNIX_TIMESTAMP](/dbms/sql/functions/unix-timestamp/) · [YEAR](/dbms/sql/functions/year/)

### Strings {#strings}

[INSTR](/dbms/sql/functions/instr/) · [LENGTH](/dbms/sql/functions/length/) · [LOWER](/dbms/sql/functions/lower/) · [LPAD](/dbms/sql/functions/lpad/) · [LTRIM](/dbms/sql/functions/ltrim/) · [RPAD](/dbms/sql/functions/rpad/) · [RTRIM](/dbms/sql/functions/rtrim/) · [SUBSTR](/dbms/sql/functions/substr/) · [SUBSTRING_INDEX](/dbms/sql/functions/substring-index/) · [UPPER](/dbms/sql/functions/upper/)

### Arrays {#arrays}

[ARRAY_AT](/dbms/sql/functions/array-at/) · [ARRAY_LENGTH](/dbms/sql/functions/array-length/) · [ARRAY_SLICE](/dbms/sql/functions/array-slice/) · [ARRAY_SPARSE](/dbms/sql/functions/array-sparse/) · [ARRAY_VALID_MASK](/dbms/sql/functions/array-valid-mask/)

### Conversion {#conversion}

[BLOB_TO_TEXT](/dbms/sql/functions/blob-to-text/) · [CAST](/dbms/sql/functions/cast/) · [EXTRACT_BIT](/dbms/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/dbms/sql/functions/extract-le-bit/) · [EXTRACT_LE_LONG](/dbms/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/dbms/sql/functions/extract-le-ulong/) · [EXTRACT_LONG](/dbms/sql/functions/extract-long/) · [EXTRACT_ULONG](/dbms/sql/functions/extract-ulong/) · [TEXT_TO_BLOB](/dbms/sql/functions/text-to-blob/) · [TO_CHAR](/dbms/sql/functions/to-char/) · [TO_HEX](/dbms/sql/functions/to-hex/) · [TO_INET_STR](/dbms/sql/functions/to-inet-str/) · [TO_IPV4](/dbms/sql/functions/to-ipv4/) · [TO_IPV4_SAFE](/dbms/sql/functions/to-ipv4-safe/) · [TO_IPV6](/dbms/sql/functions/to-ipv6/) · [TO_IPV6_SAFE](/dbms/sql/functions/to-ipv6-safe/) · [TO_NUMBER](/dbms/sql/functions/to-number/) · [TO_NUMBER_SAFE](/dbms/sql/functions/to-number-safe/)

### Sessions {#sessions}

[CURRENT_USER](/dbms/sql/functions/current-user/) · [CURRENT_USER_ID](/dbms/sql/functions/current-user-id/) · [NEXTVAL](/dbms/sql/functions/nextval/) · [SESSION_USER](/dbms/sql/functions/session-user/) · [SESSION_USER_ID](/dbms/sql/functions/session-user-id/)

### Math {#math}

[ABS](/dbms/sql/functions/abs/) · [BITAND](/dbms/sql/functions/bitand/) · [BITOR](/dbms/sql/functions/bitor/) · [CEIL](/dbms/sql/functions/ceil/) · [COS](/dbms/sql/functions/cos/) · [EXP](/dbms/sql/functions/exp/) · [FLOOR](/dbms/sql/functions/floor/) · [LN](/dbms/sql/functions/ln/) · [LOG](/dbms/sql/functions/log/) · [MOD](/dbms/sql/functions/mod/) · [PI](/dbms/sql/functions/pi/) · [POW](/dbms/sql/functions/pow/) · [POWER](/dbms/sql/functions/power/) · [RAND](/dbms/sql/functions/rand/) · [ROUND](/dbms/sql/functions/round/) · [SIN](/dbms/sql/functions/sin/) · [SQRT](/dbms/sql/functions/sqrt/) · [TAN](/dbms/sql/functions/tan/) · [TRUNC](/dbms/sql/functions/trunc/)

### Ranking and series {#ranking-and-series}

[DENSE_RANK](/dbms/sql/functions/dense-rank/) · [FIRST_VALUE](/dbms/sql/functions/first-value/) · [LAG](/dbms/sql/functions/lag/) · [LAST_VALUE](/dbms/sql/functions/last-value/) · [LEAD](/dbms/sql/functions/lead/) · [NTILE](/dbms/sql/functions/ntile/) · [RANK](/dbms/sql/functions/rank/) · [ROWNUM](/dbms/sql/functions/rownum/) · [ROW_NUMBER](/dbms/sql/functions/row-number/) · [SERIESNUM](/dbms/sql/functions/seriesnum/)

### Regular expressions {#regular-expressions}

[REGEXP_INSTR](/dbms/sql/functions/regexp-instr/) · [REGEXP_LIKE](/dbms/sql/functions/regexp-like/) · [REGEXP_REPLACE](/dbms/sql/functions/regexp-replace/) · [REGEXP_SUBSTR](/dbms/sql/functions/regexp-substr/)

### Conditions and NULL {#conditions-and-null}

[DECODE](/dbms/sql/functions/decode/) · [GREATEST](/dbms/sql/functions/greatest/) · [ISINF](/dbms/sql/functions/isinf/) · [ISNAN](/dbms/sql/functions/isnan/) · [LEAST](/dbms/sql/functions/least/) · [NVL](/dbms/sql/functions/nvl/)

### Aggregate functions {#aggregate-functions}

[APPROX_MEDIAN](/dbms/sql/functions/approx-median/) · [APPROX_P05](/dbms/sql/functions/approx-p05/) · [APPROX_P10](/dbms/sql/functions/approx-p10/) · [APPROX_P90](/dbms/sql/functions/approx-p90/) · [APPROX_P95](/dbms/sql/functions/approx-p95/) · [APPROX_PERCENTILE](/dbms/sql/functions/approx-percentile/) · [AREA](/dbms/sql/functions/area/) · [ARG_MAX](/dbms/sql/functions/arg-max/) · [ARG_MIN](/dbms/sql/functions/arg-min/) · [AVG](/dbms/sql/functions/avg/) · [COUNT](/dbms/sql/functions/count/) · [CUME_DIST](/dbms/sql/functions/cume-dist/) · [FIRST](/dbms/sql/functions/first/) · [FIRST_NOT_NULL](/dbms/sql/functions/first-not-null/) · [GROUP_CONCAT](/dbms/sql/functions/group-concat/) · [KSUM](/dbms/sql/functions/ksum/) · [LAST](/dbms/sql/functions/last/) · [LAST_NOT_NULL](/dbms/sql/functions/last-not-null/) · [MAX](/dbms/sql/functions/max/) · [MEDIAN](/dbms/sql/functions/median/) · [MIN](/dbms/sql/functions/min/) · [MODE](/dbms/sql/functions/mode/) · [NSUM](/dbms/sql/functions/nsum/) · [P05](/dbms/sql/functions/p05/) · [P10](/dbms/sql/functions/p10/) · [P90](/dbms/sql/functions/p90/) · [P95](/dbms/sql/functions/p95/) · [PERCENTILE_CONT](/dbms/sql/functions/percentile-cont/) · [PERCENTILE_DISC](/dbms/sql/functions/percentile-disc/) · [QUANTILE](/dbms/sql/functions/quantile/) · [SLOPE](/dbms/sql/functions/slope/) · [STDDEV](/dbms/sql/functions/stddev/) · [STDDEV_POP](/dbms/sql/functions/stddev-pop/) · [SUM](/dbms/sql/functions/sum/) · [SUMSQ](/dbms/sql/functions/sumsq/) · [TOP_K](/dbms/sql/functions/top-k/) · [TS_CHANGE_COUNT](/dbms/sql/functions/ts-change-count/) · [VARIANCE](/dbms/sql/functions/variance/) · [VAR_POP](/dbms/sql/functions/var-pop/)

## Syntax and examples by topic {#syntax-and-examples-by-topic}

| Category | Description |
|----------|------|
| [Aggregate Functions](/dbms/sql/functions/aggregation/) | COUNT, SUM, AVG, FIRST_NOT_NULL, LAST_NOT_NULL, ARG_MIN, ARG_MAX, KSUM, and NSUM |
| [Selection Window Functions / SUBSAMPLE](/dbms/sql/functions/subsample/) | BOOL selection results of LTTB, MINMAX, M4, UNIFORM, CADENCE, and SDT |
| [Window/Series Functions](/dbms/sql/functions/series/) | ROWNUM, SERIESNUM, OVER, ROWS, and selection window syntax |
| [Date/Time Functions](/dbms/sql/functions/datetime/) | Date/time processing with TO_DATE, TO_CHAR, DATE_TRUNC, ADD_TIME, and others |
| [JSON Functions and Dot Notation](/dbms/sql/functions/operators-json/) | JSON extraction, modification, and member access |
| [Regular Expression Functions](/dbms/sql/functions/regex/) | Regex search and transformation with REGEXP_LIKE, REGEXP_SUBSTR, and others |
| [NEXTVAL](/dbms/sql/functions/nextval/) | Automatic sequence values for Lookup table sequence columns |
| [User Context Functions](/dbms/sql/functions/functions-full/#current-session-user) | CURRENT_USER, SESSION_USER, and internal user IDs |
| [Complete Function Reference](/dbms/sql/functions/functions-full/) | Complete reference, including existing functions and CAST |

## Common rules {#common-rules}

- `NULL` input produces NULL output unless otherwise stated.
- Argument type mismatches produce `ERR-02036` or `ERR-02037`.

## Character and binary conversion {#character-and-binary-conversion}

- [CAST](/dbms/sql/functions/functions-full/#cast) covers UTF-8 character boundaries, types, lengths, and compatibility.
- [BLOB_TO_TEXT](/dbms/sql/functions/functions-full/#blob_to_text) decodes bytes in a specified character set into TEXT.
- [TEXT_TO_BLOB](/dbms/sql/functions/functions-full/#text_to_blob) encodes UTF-8 text as a BLOB in the specified character set.
- [TO_HEX](/dbms/sql/functions/functions-full/#to_hex) shows a small value in hexadecimal.

## Aggregate and selection window syntax {#aggregate-and-selection-window-syntax}

- [The full BNF of aggregate OVER and ROWS](/dbms/sql/syntax/window-function-over-syntax/#rows-bnf)
- [Types, NULLs, and ties in selection aggregates](/dbms/sql/functions/aggregation/#arg_min)
- [The compensated sums KSUM](/dbms/sql/functions/aggregation/#ksum) and [NSUM](/dbms/sql/functions/aggregation/#nsum)
- [The SUBSAMPLE clause and the BOOL window form](/dbms/sql/syntax/subsample-syntax/)
