---
type: dbms-v2
title: Find a function
weight: 30
toc: true
original: /dbms/reference/sql/functions/
description: Search by function name or task, then run a short query to compare the input and result types.
---

{{< dbms_since >}}

Select a function to see sample input, SQL, and the result type. **9.0 Standard** identifies the environment for the opening example. The version labels in the syntax reference show when a feature first appeared or changed. Set up the [shared sample data](/dbms-v2/sql/functions/sample-data/) once to compare aggregate and window functions.

{{< v2-finder >}}

## Browse by name {#by-name}

### JSON {#json}

[JSON_REMOVE](/dbms-v2/sql/functions/json-remove/) · [JSON_SET](/dbms-v2/sql/functions/json-set/) · [JSON_SET_JSON](/dbms-v2/sql/functions/json-set-json/)

### Dates and times {#dates-and-times}

[ADD_TIME](/dbms-v2/sql/functions/add-time/) · [DATE_BIN](/dbms-v2/sql/functions/date-bin/) · [DATE_TRUNC](/dbms-v2/sql/functions/date-trunc/) · [DAY](/dbms-v2/sql/functions/day/) · [DAYOFWEEK](/dbms-v2/sql/functions/dayofweek/) · [FROM_TIMESTAMP](/dbms-v2/sql/functions/from-timestamp/) · [FROM_UNIXTIME](/dbms-v2/sql/functions/from-unixtime/) · [MONTH](/dbms-v2/sql/functions/month/) · [NOW](/dbms-v2/sql/functions/now/) · [SYSDATE](/dbms-v2/sql/functions/sysdate/) · [TO_DATE](/dbms-v2/sql/functions/to-date/) · [TO_DATE_SAFE](/dbms-v2/sql/functions/to-date-safe/) · [TO_TIMESTAMP](/dbms-v2/sql/functions/to-timestamp/) · [UNIX_TIMESTAMP](/dbms-v2/sql/functions/unix-timestamp/) · [YEAR](/dbms-v2/sql/functions/year/)

### Strings {#strings}

[INSTR](/dbms-v2/sql/functions/instr/) · [LENGTH](/dbms-v2/sql/functions/length/) · [LOWER](/dbms-v2/sql/functions/lower/) · [LPAD](/dbms-v2/sql/functions/lpad/) · [LTRIM](/dbms-v2/sql/functions/ltrim/) · [RPAD](/dbms-v2/sql/functions/rpad/) · [RTRIM](/dbms-v2/sql/functions/rtrim/) · [SUBSTR](/dbms-v2/sql/functions/substr/) · [SUBSTRING_INDEX](/dbms-v2/sql/functions/substring-index/) · [UPPER](/dbms-v2/sql/functions/upper/)

### Arrays {#arrays}

[ARRAY_AT](/dbms-v2/sql/functions/array-at/) · [ARRAY_LENGTH](/dbms-v2/sql/functions/array-length/) · [ARRAY_SLICE](/dbms-v2/sql/functions/array-slice/) · [ARRAY_SPARSE](/dbms-v2/sql/functions/array-sparse/) · [ARRAY_VALID_MASK](/dbms-v2/sql/functions/array-valid-mask/)

### Conversion {#conversion}

[BLOB_TO_TEXT](/dbms-v2/sql/functions/blob-to-text/) · [CAST](/dbms-v2/sql/functions/cast/) · [EXTRACT_BIT](/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LE_LONG](/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/dbms-v2/sql/functions/extract-le-ulong/) · [EXTRACT_LONG](/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/dbms-v2/sql/functions/extract-ulong/) · [TEXT_TO_BLOB](/dbms-v2/sql/functions/text-to-blob/) · [TO_CHAR](/dbms-v2/sql/functions/to-char/) · [TO_HEX](/dbms-v2/sql/functions/to-hex/) · [TO_INET_STR](/dbms-v2/sql/functions/to-inet-str/) · [TO_IPV4](/dbms-v2/sql/functions/to-ipv4/) · [TO_IPV4_SAFE](/dbms-v2/sql/functions/to-ipv4-safe/) · [TO_IPV6](/dbms-v2/sql/functions/to-ipv6/) · [TO_IPV6_SAFE](/dbms-v2/sql/functions/to-ipv6-safe/) · [TO_NUMBER](/dbms-v2/sql/functions/to-number/) · [TO_NUMBER_SAFE](/dbms-v2/sql/functions/to-number-safe/)

### Sessions {#sessions}

[CURRENT_USER](/dbms-v2/sql/functions/current-user/) · [CURRENT_USER_ID](/dbms-v2/sql/functions/current-user-id/) · [NEXTVAL](/dbms-v2/sql/functions/nextval/) · [SESSION_USER](/dbms-v2/sql/functions/session-user/) · [SESSION_USER_ID](/dbms-v2/sql/functions/session-user-id/)

### Math {#math}

[ABS](/dbms-v2/sql/functions/abs/) · [BITAND](/dbms-v2/sql/functions/bitand/) · [BITOR](/dbms-v2/sql/functions/bitor/) · [CEIL](/dbms-v2/sql/functions/ceil/) · [COS](/dbms-v2/sql/functions/cos/) · [EXP](/dbms-v2/sql/functions/exp/) · [FLOOR](/dbms-v2/sql/functions/floor/) · [LN](/dbms-v2/sql/functions/ln/) · [LOG](/dbms-v2/sql/functions/log/) · [MOD](/dbms-v2/sql/functions/mod/) · [PI](/dbms-v2/sql/functions/pi/) · [POW](/dbms-v2/sql/functions/pow/) · [POWER](/dbms-v2/sql/functions/power/) · [RAND](/dbms-v2/sql/functions/rand/) · [ROUND](/dbms-v2/sql/functions/round/) · [SIN](/dbms-v2/sql/functions/sin/) · [SQRT](/dbms-v2/sql/functions/sqrt/) · [TAN](/dbms-v2/sql/functions/tan/) · [TRUNC](/dbms-v2/sql/functions/trunc/)

### Ranking and series {#ranking-and-series}

[DENSE_RANK](/dbms-v2/sql/functions/dense-rank/) · [FIRST_VALUE](/dbms-v2/sql/functions/first-value/) · [LAG](/dbms-v2/sql/functions/lag/) · [LAST_VALUE](/dbms-v2/sql/functions/last-value/) · [LEAD](/dbms-v2/sql/functions/lead/) · [NTILE](/dbms-v2/sql/functions/ntile/) · [RANK](/dbms-v2/sql/functions/rank/) · [ROWNUM](/dbms-v2/sql/functions/rownum/) · [ROW_NUMBER](/dbms-v2/sql/functions/row-number/) · [SERIESNUM](/dbms-v2/sql/functions/seriesnum/)

### Regular expressions {#regular-expressions}

[REGEXP_INSTR](/dbms-v2/sql/functions/regexp-instr/) · [REGEXP_LIKE](/dbms-v2/sql/functions/regexp-like/) · [REGEXP_REPLACE](/dbms-v2/sql/functions/regexp-replace/) · [REGEXP_SUBSTR](/dbms-v2/sql/functions/regexp-substr/)

### Conditions and NULL {#conditions-and-null}

[DECODE](/dbms-v2/sql/functions/decode/) · [GREATEST](/dbms-v2/sql/functions/greatest/) · [ISINF](/dbms-v2/sql/functions/isinf/) · [ISNAN](/dbms-v2/sql/functions/isnan/) · [LEAST](/dbms-v2/sql/functions/least/) · [NVL](/dbms-v2/sql/functions/nvl/)

### Aggregate functions {#aggregate-functions}

[APPROX_MEDIAN](/dbms-v2/sql/functions/approx-median/) · [APPROX_P05](/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/dbms-v2/sql/functions/approx-p10/) · [APPROX_P90](/dbms-v2/sql/functions/approx-p90/) · [APPROX_P95](/dbms-v2/sql/functions/approx-p95/) · [APPROX_PERCENTILE](/dbms-v2/sql/functions/approx-percentile/) · [AREA](/dbms-v2/sql/functions/area/) · [ARG_MAX](/dbms-v2/sql/functions/arg-max/) · [ARG_MIN](/dbms-v2/sql/functions/arg-min/) · [AVG](/dbms-v2/sql/functions/avg/) · [COUNT](/dbms-v2/sql/functions/count/) · [CUME_DIST](/dbms-v2/sql/functions/cume-dist/) · [FIRST](/dbms-v2/sql/functions/first/) · [FIRST_NOT_NULL](/dbms-v2/sql/functions/first-not-null/) · [GROUP_CONCAT](/dbms-v2/sql/functions/group-concat/) · [KSUM](/dbms-v2/sql/functions/ksum/) · [LAST](/dbms-v2/sql/functions/last/) · [LAST_NOT_NULL](/dbms-v2/sql/functions/last-not-null/) · [MAX](/dbms-v2/sql/functions/max/) · [MEDIAN](/dbms-v2/sql/functions/median/) · [MIN](/dbms-v2/sql/functions/min/) · [MODE](/dbms-v2/sql/functions/mode/) · [NSUM](/dbms-v2/sql/functions/nsum/) · [P05](/dbms-v2/sql/functions/p05/) · [P10](/dbms-v2/sql/functions/p10/) · [P90](/dbms-v2/sql/functions/p90/) · [P95](/dbms-v2/sql/functions/p95/) · [PERCENTILE_CONT](/dbms-v2/sql/functions/percentile-cont/) · [PERCENTILE_DISC](/dbms-v2/sql/functions/percentile-disc/) · [QUANTILE](/dbms-v2/sql/functions/quantile/) · [SLOPE](/dbms-v2/sql/functions/slope/) · [STDDEV](/dbms-v2/sql/functions/stddev/) · [STDDEV_POP](/dbms-v2/sql/functions/stddev-pop/) · [SUM](/dbms-v2/sql/functions/sum/) · [SUMSQ](/dbms-v2/sql/functions/sumsq/) · [TOP_K](/dbms-v2/sql/functions/top-k/) · [TS_CHANGE_COUNT](/dbms-v2/sql/functions/ts-change-count/) · [VARIANCE](/dbms-v2/sql/functions/variance/) · [VAR_POP](/dbms-v2/sql/functions/var-pop/)

## Syntax and examples by topic {#syntax-and-examples-by-topic}

| Category | Description |
|----------|------|
| [Aggregate Functions](/dbms-v2/sql/functions/aggregation/) | COUNT, SUM, AVG, FIRST_NOT_NULL, LAST_NOT_NULL, ARG_MIN, ARG_MAX, KSUM, and NSUM |
| [Selection Window Functions / SUBSAMPLE](/dbms-v2/sql/functions/subsample/) | BOOL selection results of LTTB, MINMAX, M4, UNIFORM, CADENCE, and SDT |
| [Window/Series Functions](/dbms-v2/sql/functions/series/) | ROWNUM, SERIESNUM, OVER, ROWS, and selection window syntax |
| [Date/Time Functions](/dbms-v2/sql/functions/datetime/) | Date/time processing with TO_DATE, TO_CHAR, DATE_TRUNC, ADD_TIME, and others |
| [JSON Functions and Dot Notation](/dbms-v2/sql/functions/operators-json/) | JSON extraction, modification, and member access |
| [Regular Expression Functions](/dbms-v2/sql/functions/regex/) | Regex search and transformation with REGEXP_LIKE, REGEXP_SUBSTR, and others |
| [NEXTVAL](/dbms-v2/sql/functions/nextval/) | Automatic sequence values for Lookup table sequence columns |
| [User Context Functions](/dbms-v2/sql/functions/functions-full/#current-session-user) | CURRENT_USER, SESSION_USER, and internal user IDs |
| [Complete Function Reference](/dbms-v2/sql/functions/functions-full/) | Complete reference, including existing functions and CAST |

## Common rules {#common-rules}

- `NULL` input produces NULL output unless otherwise stated.
- Argument type mismatches produce `ERR-02036` or `ERR-02037`.

## Character and binary conversion {#character-and-binary-conversion}

- [CAST](/dbms-v2/sql/functions/functions-full/#cast) covers UTF-8 character boundaries, types, lengths, and compatibility.
- [BLOB_TO_TEXT](/dbms-v2/sql/functions/functions-full/#blob_to_text) decodes bytes in a specified character set into TEXT.
- [TEXT_TO_BLOB](/dbms-v2/sql/functions/functions-full/#text_to_blob) encodes UTF-8 text as a BLOB in the specified character set.
- [TO_HEX](/dbms-v2/sql/functions/functions-full/#to_hex) shows a small value in hexadecimal.

## Aggregate and selection window syntax {#aggregate-and-selection-window-syntax}

- [The full BNF of aggregate OVER and ROWS](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)
- [Types, NULLs, and ties in selection aggregates](/dbms-v2/sql/functions/aggregation/#arg_min)
- [The compensated sums KSUM](/dbms-v2/sql/functions/aggregation/#ksum) and [NSUM](/dbms-v2/sql/functions/aggregation/#nsum)
- [The SUBSAMPLE clause and the BOOL window form](/dbms-v2/sql/syntax/subsample-syntax/)
