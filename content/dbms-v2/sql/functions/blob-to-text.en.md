---
type: dbms-v2
title: BLOB_TO_TEXT
weight: 219
toc: true
hiddenNav: true
funcgroup: Conversion
description: Read a stored message by decoding its bytes with the original character set.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('motor', 'UTF-8'), 'UTF-8');
```

**Result type for this input**  `TEXT`

**Expected result**  `motor`

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

Decodes the bytes of a BLOB or BINARY from the specified character set into UTF-8 TEXT.

```sql
BLOB_TO_TEXT(data, charset)
```

| Argument, result | Contract |
|---|---|
| data | A BLOB or BINARY. The original bytes, not a HEX string itself |
| charset | A required VARCHAR/TEXT/CLOB string. The names below are case-insensitive |
| Return type | TEXT. Up to 64 MiB, measured on the actual converted UTF-8 output |

| charset | Meaning |
|---|---|
| UTF-8 | UTF-8 |
| CP949 | Korean extended Wansung |
| ISO-8859-1 | Latin-1 |
| UTF-16LE | little endian UTF-16 |
| UTF-16BE | big endian UTF-16 |

Whitespace in a name is not stripped automatically, and other spellings such as UTF8 or UTF-16 are
not guessed.
The UTF-16 byte order is determined by the charset name.

### Decoding and roundtrip examples {#decoding-and-roundtrip-examples}

```sql
SELECT BLOB_TO_TEXT(CAST('EAB080' AS BLOB),'UTF-8');
-- 가
SELECT BLOB_TO_TEXT(CAST('B0A1' AS BLOB),'CP949');
-- 가
SELECT BLOB_TO_TEXT(CAST('E9' AS BLOB),'ISO-8859-1');
-- é
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('가😀A','UTF-16LE'),'UTF-16LE');
-- 가😀A
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('가😀A','UTF-16BE'),'UTF-16BE');
-- 가😀A
SELECT TO_HEX(BLOB_TO_TEXT(CAST('FFFE4100' AS BLOB),'UTF-16LE'));
-- EFBBBF41: the BOM is preserved as U+FEFF, followed by UTF-8 A
```

Trying to inspect CP949 bytes as HEX through a character CAST can raise a UTF-8 error.
When you know the encoding is CP949, decode it explicitly as in the second example.

### Errors, NULL, empty values, and the BOM {#errors-null-empty-values-and-the-bom}

- If data or charset is SQL NULL, the result is NULL. A zero-byte input produces an empty TEXT value.
- Invalid encodings, incomplete characters, unsupported character sets, and incorrect argument types raise errors. Machbase does not substitute replacement characters or truncate the result silently.
- Unicode U+0000 is an error. Distinguish it from a 00 byte that is part of a valid UTF-16
  character.
- The BOM is not stripped automatically. An input BOM is preserved as U+FEFF.
- The exact output size and the execution memory budget are checked. The output can be larger than
  the source.

Run the following error examples separately from the successful examples.

```sql
SELECT BLOB_TO_TEXT(CAST('FF' AS BLOB),'UTF-8');
-- error: invalid UTF-8
SELECT BLOB_TO_TEXT(CAST('00' AS BLOB),'UTF-8');
-- error: U+0000
SELECT BLOB_TO_TEXT(CAST('41' AS BLOB),'UTF-16LE');
-- error: incomplete UTF-16 code unit
SELECT BLOB_TO_TEXT(CAST('41' AS BLOB),'UTF8');
-- error: unsupported charset name
```

### Size, metadata, and support scope {#size-metadata-and-support-scope}

The maximum output of a conversion function is the 64 MiB of the TEXT type. This differs from
CAST's 32,767-byte limit for TEXT/CLOB/BLOB/JSON output. The declared length of a non-constant
result is the TEXT maximum, while a constant-folded result can shrink to the actual value length.
Check the client's small display and receive buffer limits separately as well.

Supported in both Standard and Cluster. Build Cluster nodes from the same version that supports
the function.
Binding and receiving genuinely empty values requires a server and driver that support protocol
4.0.5.
INSERTing into a table or column that cannot store a genuinely empty value is an error. It is not
turned into NULL.

- [TEXT_TO_BLOB](/dbms-v2/sql/functions/text-to-blob/)
- [CAST](/dbms-v2/sql/functions/cast/)
- [Compatibility of empty values and NULL](/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/#transmitting-genuinely-empty-values)
