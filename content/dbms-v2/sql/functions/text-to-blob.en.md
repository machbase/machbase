---
type: dbms-v2
title: TEXT_TO_BLOB
weight: 313
toc: true
hiddenNav: true
funcgroup: Conversion
description: Encode a string with the specified character encoding and store its bytes.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_HEX(TEXT_TO_BLOB('AB', 'UTF-8'));
```

**Result type for this input**  `VARCHAR`

**Expected result**  `4142`

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

Encodes the UTF-8 characters of a VARCHAR/TEXT/CLOB into a BLOB in the specified character set.

```sql
TEXT_TO_BLOB(text, charset)
```

| Argument, result | Contract |
|---|---|
| text | UTF-8 characters of a VARCHAR/TEXT/CLOB. Not interpreted as HEX input |
| charset | A required character argument. UTF-8, CP949, ISO-8859-1, UTF-16LE, UTF-16BE |
| Return type | BLOB. Up to 64 MiB, measured on the actual encoded output |

Character set names are case-insensitive. A NULL data or charset argument returns NULL. A zero-length input remains a zero-length BLOB. The SQL literal `''` still means NULL.

### Character encoding versus HEX input {#character-encoding-versus-hex-input}

```sql
SELECT TO_HEX(TEXT_TO_BLOB('가','UTF-8'));
-- EAB080
SELECT TO_HEX(TEXT_TO_BLOB('가','CP949'));
-- B0A1
SELECT TO_HEX(TEXT_TO_BLOB('A','UTF-16LE'));
-- 4100
SELECT TO_HEX(TEXT_TO_BLOB('A','UTF-16BE'));
-- 0041
SELECT TO_HEX(TEXT_TO_BLOB('4142','UTF-8'));
-- 34313432: the characters 4,1,4,2
SELECT TO_HEX(CAST('4142' AS BLOB));
-- 4142: HEX input 41 42
```

The TO_HEX examples above are for inspecting the bytes of small values. Receive large BLOBs with
the client's binary API and streams, and do not assume unlimited expansion into a VARCHAR result.

```sql
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('가나다','CP949'),'CP949');
-- 가나다
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('é','ISO-8859-1'),'ISO-8859-1');
-- é
```

### Conversion errors and the output limit {#conversion-errors-and-the-output-limit}

A character that cannot be represented, invalid UTF-8, U+0000, and an unsupported charset are
errors.
No replacement character is inserted and nothing is silently truncated. The error SQL below is kept
separate from the working examples.

```sql
SELECT TEXT_TO_BLOB('😀','CP949');
-- error: not representable in the target character set
SELECT TEXT_TO_BLOB('가','ISO-8859-1');
-- error: not representable in the target character set
```

A BOM is not added automatically. A 00 byte that is part of a valid UTF-16 character is not a NUL
character. The 64 MiB limit applies to the output size, together with the execution memory budget,
so encoding into UTF-16 or similar can fail even when the input is below the limit because the
output grows.
The supported editions, empty-value handling, and constant result length rules are the same as for
[BLOB_TO_TEXT](/dbms-v2/sql/functions/blob-to-text/).
