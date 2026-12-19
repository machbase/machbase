---
type: dbms
title: DECIMAL と NUMERIC の固定小数点数
weight: 20
toc: true
description: 単価、税率、計測値に必要な精度と小数点以下の桁数を決め、丸め後の値域を確認します。
aliases:
  - /dbms/reference/sql/types/decimal-numeric-fixed-point/
  - /dbms-9.0/reference/sql/types/decimal-numeric-fixed-point/
---

{{< dbms_since "v8.7.0" >}}

金額を小数点以下 2 桁まで正確に保存するには、`DECIMAL(M,2)` を使います。`M` は整数部と小数部を合わせた桁数です。たとえば `DECIMAL(5,2)` は整数部 3 桁、小数部 2 桁で、−999.99 から 999.99 までを格納できます。

`NUMERIC`、`DEC`、`FIXED`、`NUMBER` は `DECIMAL` の別名です。Machbase は互換性のために `NUMBER` を用意しています。`DESC`、`SHOW`、結果のメタデータには標準名 `DECIMAL` が表示されます。

## 宣言構文 {#declaration-syntax}

```text
DECIMAL
DECIMAL(precision)
DECIMAL(precision, scale)

NUMERIC
NUMERIC(precision)
NUMERIC(precision, scale)
```

| 宣言 | 解釈 |
|------|------|
| `DECIMAL` | `DECIMAL(10,0)` |
| `DECIMAL(M)` | `DECIMAL(M,0)` |
| `DECIMAL(M,D)` | precision `M`, scale `D` |

- precision は有効数字の総桁数で、`1` から `65` まで指定します。
- scale は小数部の桁数で、`0` から `30` まで指定します。
- scale は precision を超えることはできません。
- `UNSIGNED` と `ZEROFILL` はサポートしません。
- `CREATE TABLE` で `DECIMAL(M,D)` の後に `DEFAULT` を付けると構文エラーになります。値を指定する場合は、INSERT の対象列と値のリストに明記してください。

```sql
CREATE TRANSACTION TABLE invoice_rate (
    invoice_id LONG PRIMARY KEY,
    amount     DECIMAL(18,2),
    tax_rate   NUMERIC(7,4)
);
```

## 丸めと範囲超過 {#rounding-and-overflow}

入力値の小数桁数が scale を超えた場合は、中間値を 0 から遠ざかる方向へ丸める
round-half-away-from-zero を適用します。

```sql
CREATE TRANSACTION TABLE decimal_rounding (
    id     INTEGER PRIMARY KEY,
    amount DECIMAL(5,2)
);

INSERT INTO decimal_rounding VALUES (1, 1.235);   -- 1.24
INSERT INTO decimal_rounding VALUES (2, -1.235);  -- -1.24
```

小数部の丸めにより整数部の桁数が増えることがあります。以下はすべて `DECIMAL(5,2)` の例です。

| 入力 | 丸めた結果 | 保存結果 |
|---:|---:|---|
| 1.235 | 1.24 | 保存 |
| −1.235 | −1.24 | 保存 |
| 999.994 | 999.99 | 保存 |
| 999.995 | 1000.00 | 整数部が 4 桁になり、範囲を超えるため `ERR-02053` |

範囲外の値はエラーになります。NULL は数値と別に管理されるため、測定値 0.00 と値が不明な状態を区別できます。

## テーブルタイプ別サポート {#support-by-table-type}

| テーブルタイプ | DECIMAL 列 | 主な用途 |
|------------|:------------:|----------------|
| LOG | O | 金額と精算イベントの正確な集計 |
| TAG | O | 小数部の桁数が決まっている測定値や集計対象の列 |
| VOLATILE | O | 状態、キャッシュ値、主キー |
| LOOKUP | O | 基準額と比率、主キー、セカンダリインデックス |
| TRANSACTION | O | リレーショナルな業務データ、PK/UNIQUE/通常インデックス |

```sql
CREATE LOG TABLE payment_log (
    occurred_at DATETIME,
    amount      DECIMAL(18,2)
);

CREATE TAG TABLE meter_value (
    name   VARCHAR(80) PRIMARY KEY,
    time   DATETIME BASETIME,
    value  DECIMAL(24,6)
);

CREATE VOLATILE TABLE exchange_cache (
    rate_key DECIMAL(12,6) PRIMARY KEY,
    label    VARCHAR(32)
);

CREATE LOOKUP TABLE price_rule (
    rule_id LONG PRIMARY KEY,
    amount  DECIMAL(18,2)
);
```

Cluster Edition では LOG/TAG テーブルの DECIMAL 列と DDL 伝播をサポートします。TRANSACTION テーブルは
DECIMAL 型とは関係なく Standard Edition で使用します。

## 比較とインデックス {#comparison-and-indexes}

すべてのテーブルエンジンは同じ DECIMAL 比較規則を使用します。表現する scale が異なっても、数値が同じなら等しい値として比較します。

```sql
-- 1、1.0、1.00は等値・PK・UNIQUEの比較で同じ値です。
SELECT * FROM price_rule WHERE amount = 1.00;
```

VOLATILE と LOOKUP の主キーインデックス、および TRANSACTION の通常のインデックス、UNIQUE、PRIMARY KEY に DECIMAL を使えます。TRANSACTION のインデックスでは、等価比較、範囲検索、ソートのすべてで同じ数値順が使われます。

ビューが返す DECIMAL 列も精度と小数部の桁数を維持します。`DESC`、`SHOW`、`M$SYS_COLUMNS`、クライアントの結果メタデータで precision と scale をそれぞれ確認できます。

## 式と集約関数 {#expressions-and-aggregates}

`+`、`-`、`*`、`/`、`ROUND`、`TRUNC`、[CAST](/ja/dbms/sql/functions/functions-full/#cast)と次の集計・ソート操作で
DECIMAL 値を使用できます。

- `SUM`, `AVG`, `MIN`, `MAX`
- `GROUP BY`, `ORDER BY`, `DISTINCT`

固定小数点演算に対応していない高度な統計関数、パーセンタイル、`TOP_K` などは DECIMAL を DOUBLE に変換して計算するため、結果が近似値になることがあります。

## 入出力とクライアントマッピング {#input-output-and-client-mappings}

machloader の `.fmt`、CSV インポート/エクスポート、Append 経路は、符号、NULL、precision、scale を保持します。浮動小数点型を経由せず、文字列または各言語の decimal 型で渡してください。

| インターフェース | 推奨マッピング |
|-----------|-----------|
| ODBC | `SQL_DECIMAL` / `SQL_NUMERIC`, `SQL_C_NUMERIC` |
| JDBC | `java.math.BigDecimal` |
| Python | `decimal.Decimal` |
| Node.js | decimal 互換の文字列、またはコネクターの decimal 表現 |
| .NET | `decimal`, `DbType.Decimal` |

Go で NUMERIC を扱う場合も、`float64` を経由せずに、ドライバーが提供する固定小数点型または文字列で渡します。

## 型の選択 {#choosing-a-type}

- 通貨、税率、精算額など 10 進数の正確性が必要な場合は `DECIMAL` を使用します。
- センサーの実数値など、近似値と広い指数範囲が重要な場合は `FLOAT` または `DOUBLE` を使用します。
- 保存、比較、演算の途中で DECIMAL を DOUBLE に変換すると、丸めによる差が生じることがあります。
