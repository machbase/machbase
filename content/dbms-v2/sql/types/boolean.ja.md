---
type: dbms-v2
title: BOOLEAN の真・偽・不明
weight: 60
toc: true
description: 装置が停止した場合と状態がまだ届いていない場合を区別し、条件ごとに残る行を確認します。
original: /ja/dbms/reference/sql/types/boolean/
---

{{< dbms_since "v9.0.0" >}}

機器の稼働状態には `BOOLEAN` を使います。稼働中は `TRUE`、停止中は `FALSE`、まだ状態を受信していない場合は `NULL` を格納します。

```sql
SELECT TRUE, FALSE, TRUE AND NULL, FALSE AND NULL;
```

結果は `true`、`false`、`NULL`、`false` です。状態が判明している行は `IS NOT NULL` で選択します。

## 停止中の装置と応答のない装置 {#stopped-devices-and-unresponsive-devices}

空の実習用データベースに装置を 3 台登録します。1 番は停止中、2 番は稼働中、3 番はまだ応答がありません。

```sql
CREATE LOOKUP TABLE device_flags (
    id INTEGER PRIMARY KEY,
    active BOOLEAN DEFAULT 0
);
INSERT INTO device_flags VALUES (1, 0);
INSERT INTO device_flags VALUES (2, 1);
INSERT INTO device_flags VALUES (3, NULL);

SELECT COUNT(*) AS total, COUNT(active) AS known FROM device_flags;
SELECT id FROM device_flags WHERE active ORDER BY id;
SELECT id FROM device_flags WHERE NOT active ORDER BY id;
SELECT id FROM device_flags WHERE active IS NOT TRUE ORDER BY id;
```

| 確認したい状態 | 条件 | ID |
|---|---|---|
| 稼働中 | `WHERE active` | 2 |
| 停止を確認済み | `WHERE NOT active` | 1 |
| 稼働を確認できない | `WHERE active IS NOT TRUE` | 1, 3 |

全体は 3 行で、状態が判明している装置は `COUNT(active) = 2` 台です。停止を確認できた装置だけを集計する場合は `NOT active` を使います。応答のない装置も点検対象なら `active IS NOT TRUE` を使います。

実習で作成したテーブルは `DROP TABLE device_flags;` で削除します。

## 入力と比較 {#input-and-comparison}

| 入力方法 | 整数 0 | 整数 1 | その他の整数 |
|---|---|---|---|
| INSERT、UPDATE、DEFAULT、整数のバインド、比較 | 偽 | 真 | 自動変換不可 |
| `CAST(整数 AS BOOLEAN)` | 偽 | 真 | 真 |

浮動小数点数や DECIMAL は真偽値に自動変換されません。複数のステータスコードにそれぞれ異なる意味がある場合は、整数の列を使い続けてください。

[入力例](/ja/dbms-v2/schema-design/schema-objects-definition/#schedule)

```sql
SELECT CAST(TRUE AS INTEGER), CAST(FALSE AS INTEGER),
       CAST(NULL AS BOOLEAN);
```

真と偽を整数に変換するとそれぞれ 1 と 0 です。NULL はそのままです。

## NULL と条件式 {#null-in-predicates}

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

`WHERE` は条件が真の行だけを残します。数値だけを指定すると `ERR-02135` が発生します。真の行だけを数えるには、`WHERE flag` で絞り込んで `COUNT(*)` を使います。BOOLEAN には `SUM`、`AVG`、`MIN`、`MAX` を適用できません。

文字列変換では大文字小文字と前後の空白を無視します。真は true、yes、on、1、偽は false、no、off、0 です。t、n、of は一意ですが o は曖昧です。明示的な整数 CAST
は 0 以外を真とします。

```sql
SELECT CAST(2 AS BOOLEAN), CAST(-1 AS BOOLEAN), CAST('of' AS BOOLEAN);
```

最初の 2 つの値は true、最後の値は false です。次の例では、最初は 2 番だけが返り、UPDATE 後は 1 番と 2 番が返ります。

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
```

最後の 2 つの比較結果はどちらも真です。結果を確認したら、今作成したテーブルだけを削除してください。

```sql
DROP TABLE MB90_duty_flag;
```

`IN (0, 1)` と `BETWEEN 0 AND 1` は NULL を除きます。Cluster の分散 IN 副問い合わせは WHERE 最上位の AND 条件で使います。分散 NOT IN 副問い合わせは 7050 ですが、値リストは使えます。

### BOOL と不明な状態 {#bool-and-unknown-states}

```sql
SELECT CAST('yes' AS BOOL), NULL IS NOT TRUE;
```

BOOL は BOOLEAN の別名です。どちらも true です。WHERE NOT flag は偽のみ、WHERE flag IS NOT TRUE
は不明も含みます。数値だけの次の条件は 2135 になります。

```sql
SELECT 1 WHERE 1;
```

### 表示と条件 {#display-and-filtering}

```sql
SELECT TRUE AS flag, 1 AS n, 0 = 1 AS matched, CAST(NULL AS BOOLEAN) AS missing;
SELECT TRUE AS t, FALSE AS f;
SELECT CAST(NULL AS BOOLEAN) AS n;
SELECT TRUE OR NULL AS a, FALSE AND NULL AS b, NOT TRUE AS c;
SELECT 1 AS n WHERE TRUE AND NULL;
```

最初の結果の true は論理値で、1 は整数です。NULL を返す行と、条件に一致する行がなく 1 行も返らない結果を区別してください。
