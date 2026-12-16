---
type: docs
title: 'BOOLEAN'
weight: 60
toc: true
---

{{< dbms_since "v9.0.0" >}}

機器の稼働状態には `BOOLEAN` を使います。稼働中は `TRUE`、停止中は `FALSE`、まだ状態を受信していない場合は `NULL` を格納します。

```sql
SELECT TRUE, FALSE, TRUE AND NULL, FALSE AND NULL;
```

結果は `true`、`false`、`NULL`、`false` です。状態が判明している行は `IS NOT NULL` で選択します。

## 入力と比較

INSERT、UPDATE、DEFAULT、整数のバインドと比較では、整数の `0` が偽、`1` が真です。他の整数、浮動小数点数、DECIMAL
は自動変換されません。複数の状態を表すコードには整数列を使います。

[入力例](../../../../data-modeling-table-design/schema-objects-definition/#schedule)

```sql
SELECT CAST(TRUE AS INTEGER), CAST(FALSE AS INTEGER),
       CAST(NULL AS BOOLEAN);
```

真と偽を整数に変換するとそれぞれ 1 と 0 です。NULL はそのままです。

## NULL と条件式

```sql
SELECT NULL IS UNKNOWN AS undecided,
       FALSE AND NULL AS and_result,
       TRUE OR NULL AS or_result;
SELECT CAST('yes' AS BOOLEAN) AS enabled,
       CAST(0 AS BOOLEAN) AS disabled,
       CAST(TRUE AS INTEGER) AS one_value;
SELECT TRUE OR NULL, FALSE AND NULL, NOT TRUE, TRUE AND NULL;
```

| SQL | 結果 |
|---|---|
| TRUE OR NULL | true |
| FALSE AND NULL | false |
| NOT TRUE | false |
| TRUE AND NULL | NULL |

WHERE は真の行だけを残します。数値だけではエラー2135です。COUNT(flag) は NULL を除き真偽の両方を数えます。真だけなら WHERE flag で絞ります。BOOLEAN に
SUM、AVG、MIN、MAX は使えません。

文字列変換では大文字小文字と前後の空白を無視します。真は true、yes、on、1、偽は false、no、off、0 です。t、n、of は一意ですが o は曖昧です。明示的な整数 CAST
は0以外を真とします。

```sql
SELECT CAST(2 AS BOOLEAN), CAST(-1 AS BOOLEAN), CAST('of' AS BOOLEAN);
```

最初の2値は true、最後は false です。次の例は最初に id 2 だけ、更新後に 1 と 2 を返します。

```sql
CREATE LOOKUP TABLE MB90_duty_flag (
    id INTEGER PRIMARY KEY,
    active BOOLEAN DEFAULT 0
);
INSERT INTO MB90_duty_flag VALUES(1, 0);
INSERT INTO MB90_duty_flag VALUES(2, 1);
SELECT id FROM MB90_duty_flag WHERE active = 1;
UPDATE MB90_duty_flag SET active = 1 WHERE id = 1;
SELECT id FROM MB90_duty_flag WHERE 1 = active ORDER BY id;
SELECT TRUE = 1, FALSE = 0;
DROP TABLE MB90_duty_flag;
```

`IN (0, 1)` と `BETWEEN 0 AND 1` は NULL を除きます。Cluster の分散 IN 副問い合わせは WHERE 最上位の AND 条件で使います。分散 NOT IN 副問い合わせは7050ですが、値リストは使えます。

### BOOL と不明な状態

```sql
SELECT CAST('yes' AS BOOL), NULL IS NOT TRUE;
```

BOOL は BOOLEAN の別名です。どちらも true です。WHERE NOT flag は偽のみ、WHERE flag IS NOT TRUE
は不明も含みます。数値だけの次の条件は2135になります。

```sql
SELECT 1 WHERE 1;
```

### 表示と条件

```sql
SELECT TRUE AS flag, 1 AS n, 0 = 1 AS matched, CAST(NULL AS BOOLEAN) AS missing;
SELECT TRUE AS t, FALSE AS f;
SELECT CAST(NULL AS BOOLEAN) AS n;
SELECT TRUE OR NULL AS a, FALSE AND NULL AS b, NOT TRUE AS c;
SELECT 1 AS n WHERE TRUE AND NULL;
```

最初の true は論理値、1 は整数です。NULL を含む1行と条件に一致しない0行を区別します。
