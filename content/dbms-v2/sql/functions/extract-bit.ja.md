---
type: dbms-v2
title: EXTRACT_BIT
weight: 234
toc: true
hiddenNav: true
funcgroup: 変換
description: バイナリフレームからビットや数値を抽出します。フィールドの位置とバイト順を確認します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT EXTRACT_BIT(X'80',0), EXTRACT_LE_BIT(X'80',0);
```

**この入力の結果型**  `SHORT`, `SHORT`

**期待される結果**  `1`, `0`

0x80 の最上位ビットは 1 で、最下位ビットは 0 です。同じ位置 0 でも関数によって意味が異なります。入力は BINARY または VARBINARY です。

関連項目 · [EXTRACT_LE_BIT](/ja/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/ja/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/ja/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/ja/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/ja/dbms-v2/sql/functions/extract-le-ulong/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

バイナリフレームからビットを抽出する関数群です。`EXTRACT_*` はビッグエンディアン、`EXTRACT_LE_*` はリトルエンディアンを使用します。すべての関数は `BINARY/VARBINARY` を入力に取り、frame が NULL なら結果も NULL です。

**エンディアンモデル**

- `EXTRACT_*` は MSB 優先で読み取ります。`bit 0` は `byte[0]` の MSB です。
- `EXTRACT_LE_*` は LSB 優先で読み取ります。`bit 0` は `byte[0]` の LSB です。
- ビットの添字はフレーム全体を基準とする 0 始まりです。

**共通規則**

- 単一ビットでは `0 <= bit_pos < frame_bits` を満たす必要があります。
- 範囲を抽出する場合は `start_bit >= 0`、`1 <= bit_count <= 64`、`start_bit + bit_count <= frame_bits` のすべてを満たす必要があります。
- `EXTRACT_FLOAT*` は 32 ビット、`EXTRACT_DOUBLE*` は 64 ビットを読み取ります。
- 符号付き抽出は 2 の補数（two's complement）として解釈し、64 ビットへ符号拡張します。
- 範囲が不正な場合は `ERR_QP_INVALID_ARG_VALUE`（`ERR-02229` 系）が発生します。
- 引数の型が正しくない場合は `ERR_QP_FUNCTION_ARG_TYPE` が発生します。

### EXTRACT_BIT {#extract_bit}

```
EXTRACT_BIT(frame, bit_pos) / EXTRACT_LE_BIT(frame, bit_pos) → TINYINT
```

単一ビットを 0 または 1 で返します。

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

1～64 ビットを符号なし整数、または 2 の補数の整数として読み取ります。

```sql
-- frame = 0x12 34
SELECT EXTRACT_ULONG(frame, 0, 16)    AS be_u16,  -- 0x1234
       EXTRACT_LE_ULONG(frame, 0, 16) AS le_u16   -- 0x3412
FROM (SELECT X'1234' AS frame) bytes_in;
```

最初の列は 4,660、2 番目の列は 13,330 です。同じ 2 バイトを読んでも、どちらを上位バイトとするかによって結果が変わります。

### EXTRACT_FLOAT,EXTRACT_DOUBLE {#extract_floatextract_double}

```
EXTRACT_FLOAT(frame, start_bit) → FLOAT
EXTRACT_LE_FLOAT(frame, start_bit) → FLOAT
EXTRACT_DOUBLE(frame, start_bit) → DOUBLE
EXTRACT_LE_DOUBLE(frame, start_bit) → DOUBLE
```

32/64 ビットを IEEE754 の float/double として再解釈します。指定したビット範囲は frame 内に収まる必要があります。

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

1～64 ビットを、`signed=0` なら符号なし値、`signed=1` なら 2 の補数の符号付き値として読み取り、`raw * scale + offset` を返します。

```sql
-- 20ビットのセンサー値、scale 0.01、offset -40.0
SELECT EXTRACT_SCALED_DOUBLE(frame, 0, 20, 0, 0.01, -40.0)    AS be_value,
       EXTRACT_LE_SCALED_DOUBLE(frame, 0, 20, 0, 0.01, -40.0) AS le_value
FROM (SELECT X'010203' AS frame) sample;
```

この設定では、先頭 20 ビットをビッグエンディアンで読むと約 1.28、リトルエンディアンで読むと約 1,931.21 です。実際のセンサーフレームでは、装置の仕様でバイト順、ビットの開始位置、符号の有無を先に確認してください。
