---
type: dbms-v2
title: ARRAY_SPARSE
weight: 214
toc: true
hiddenNav: true
funcgroup: 配列
description: 信号のある位置だけを指定して長い数値配列を作ります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT ARRAY_LENGTH(ARRAY_SPARSE(INT32[4], 0 => 10, 3 => 40));
```

**この入力の結果型**  `LONG`

**期待される結果**  `4`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}}

`ARRAY_SPARSE` は数値 `ARRAY` で値のある位置だけを指定します。位置は 0 始まりで、省略した位置は要素の NULL になります。

```sql
-- 同名のテーブルがない実習環境で一度だけ作成します。
CREATE LOG TABLE V2F_SPARSE (id INTEGER, channels INTEGER[4]);

-- 対象の列から型と長さを決定します。
INSERT INTO V2F_SPARSE (id, channels)
VALUES (1, ARRAY_SPARSE(0 => 10, 3 => 40));

-- 対象列のない式では型とcardinalityを明示します。
SELECT ARRAY_SPARSE(INT32[4], 0 => 10, 3 => 40);

-- 角括弧の省略形は最大position + 1からcardinalityを推論します。
SELECT [1 => 12, 33 => 23];
SELECT id, channels[0], channels[1], channels[2], channels[3] FROM V2F_SPARSE;
```

最後のクエリで ID 1 の 4 要素は 10、NULL、NULL、40 です。角括弧による省略形で対象の配列がある場合は、その型と長さを使います。単独の式では全要素を順に並べた場合と同様に、共通の数値型を推論します。最大位置に 1 を加えた値が長さになるため、位置 33 を指定した配列の長さは 34 です。

対象の型が指定されず全要素が NULL の場合、または位置が重複するか範囲外の場合はエラーになります。実習後は自分で作ったテーブルだけを削除してください。

```sql
DROP TABLE V2F_SPARSE;
```

入力方法と各 SDK のスパース配列オブジェクトについては[スパース ARRAY と Append の列指定](/ja/dbms-v2/connect/data-input-load-export/array-append/)を参照してください。
