---
type: dbms-v2
title: EXTRACT_BIT
weight: 234
toc: true
hiddenNav: true
funcgroup: Conversion
description: Extract bits or numbers from a binary frame. Check the field position and byte order.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT EXTRACT_BIT(X'80',0), EXTRACT_LE_BIT(X'80',0);
```

**Result type for this input**  `SHORT`, `SHORT`

**Expected result**  `1`, `0`

In 0x80 the most significant bit is 1 and the least significant bit is 0. The two functions interpret position 0 differently. The input is BINARY or VARBINARY.

See also · [EXTRACT_LE_BIT](/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/dbms-v2/sql/functions/extract-le-ulong/)

## Syntax and usage {#reference}

{{< v2-cut >}}

These functions extract bits from a binary frame. `EXTRACT_*` uses big-endian order and `EXTRACT_LE_*` uses little-endian order. All accept `BINARY/VARBINARY` input and return NULL when the frame is NULL.

**Byte and bit order**

- `EXTRACT_*` uses MSB-first order (`bit 0` is the MSB of `byte[0]`).
- `EXTRACT_LE_*` uses LSB-first order (`bit 0` is the LSB of `byte[0]`).
- Bit indexes are 0-based across the entire frame.

**Common Rules**

- For one bit, use `0 <= bit_pos < frame_bits`.
- For a range, use `start_bit >= 0`, `1 <= bit_count <= 64`, and `start_bit + bit_count <= frame_bits`.
- `EXTRACT_FLOAT*` reads 32 bits. `EXTRACT_DOUBLE*` reads 64 bits.
- Signed extraction interprets the bits as a two's complement value and sign-extends it to 64 bits.
- An invalid range raises `ERR_QP_INVALID_ARG_VALUE` (`ERR-02229` family).
- An incorrect argument type raises `ERR_QP_FUNCTION_ARG_TYPE`.

### EXTRACT_BIT {#extract_bit}

```
EXTRACT_BIT(frame, bit_pos) / EXTRACT_LE_BIT(frame, bit_pos) → TINYINT
```

Returns one bit as 0 or 1.

```sql
-- frame = 0x80 (1000 0000)
SELECT EXTRACT_BIT(frame, 0)    AS be_bit0,
       EXTRACT_LE_BIT(frame, 0) AS le_bit0
FROM (SELECT X'80' AS frame) bits;
```

### EXTRACT_LONG, EXTRACT_ULONG {#extract_long-extract_ulong}

```
EXTRACT_ULONG(frame, start_bit, bit_count) → BIGINT UNSIGNED
EXTRACT_LE_ULONG(frame, start_bit, bit_count) → BIGINT UNSIGNED
EXTRACT_LONG(frame, start_bit, bit_count) → BIGINT
EXTRACT_LE_LONG(frame, start_bit, bit_count) → BIGINT
```

Read 1 to 64 bits as an unsigned integer or a signed two's complement integer.

```sql
-- frame = 0x12 34
SELECT EXTRACT_ULONG(frame, 0, 16)    AS be_u16,  -- 0x1234
       EXTRACT_LE_ULONG(frame, 0, 16) AS le_u16   -- 0x3412
FROM (SELECT X'1234' AS frame) bytes_in;
```

The first column is 4,660 and the second is 13,330. Reading the same two bytes produces different results depending on which byte supplies the high-order bits.

### EXTRACT_FLOAT,EXTRACT_DOUBLE {#extract_floatextract_double}

```
EXTRACT_FLOAT(frame, start_bit) → FLOAT
EXTRACT_LE_FLOAT(frame, start_bit) → FLOAT
EXTRACT_DOUBLE(frame, start_bit) → DOUBLE
EXTRACT_LE_DOUBLE(frame, start_bit) → DOUBLE
```

Reinterprets 32/64 bits as IEEE 754 float/double. The specified bit range must fit
within the frame.

```sql
SELECT EXTRACT_FLOAT(frame, 0)      AS be_f32,
       EXTRACT_LE_FLOAT(frame, 0)   AS le_f32,
       EXTRACT_DOUBLE(frame, 64)    AS be_f64,
       EXTRACT_LE_DOUBLE(frame, 64) AS le_f64
FROM (SELECT X'3F800000000000003FF0000000000000' AS frame) sensor_bin;
```

### EXTRACT_SCALED_DOUBLE {#extract_scaled_double}

```
EXTRACT_SCALED_DOUBLE(frame, start_bit, bit_count, signed, scale, offset) → DOUBLE
EXTRACT_LE_SCALED_DOUBLE(frame, start_bit, bit_count, signed, scale, offset) → DOUBLE
```

Read 1 to 64 bits as an unsigned value when `signed=0` or a signed two's complement value when `signed=1`, then return `raw * scale + offset`.

```sql
-- 20-bit sensor value, scale 0.01, offset -40.0
SELECT EXTRACT_SCALED_DOUBLE(frame, 0, 20, 0, 0.01, -40.0)    AS be_value,
       EXTRACT_LE_SCALED_DOUBLE(frame, 0, 20, 0, 0.01, -40.0) AS le_value
FROM (SELECT X'010203' AS frame) sample;
```

With these settings, reading the first 20 bits in big-endian order gives about 1.28, while little-endian order gives about 1,931.21. For actual sensor frames, check the byte order, starting bit position, and signedness in the device specification first.
