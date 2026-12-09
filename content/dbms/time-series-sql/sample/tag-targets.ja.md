---
type: docs
title: '13.3.6 タグ集合の特定時刻の値を取得する'
weight: 60
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/tag-targets/
---

{{< dbms_since "v8.9.0" >}}

ダッシュボードの時間スライダーをある時点に合わせたときなど、
「特定の時刻に各設備がどの値だったか」を取得する方法です。

要点は、**タグの一覧を左入力にすること**です。
METADATAから対象タグの集合を作り、各タグに目標時刻を付け、その一覧を左にして時系列JOINを実行します。
これにより、その時刻に観測がないタグもNULLの行として残ります（例3）。
観測があるタグだけを返すと設備自体が画面から消えて見えるため、この構造が役立ちます。

| 必要な値 | 使用する機能 |
|---|---|
| 実測値のうち最も近い値 | [NEAREST JOIN](../../joins/nearest/) + TOLERANCE |
| 前後の観測から計算した推定値 | [INTERPOLATE JOIN](../../joins/interpolate/) + COLUMNS、MAX GAP |

全タグに同じ目標時刻を使うことも、タグごとに異なるDATETIMEを作ることもできます。
派生入力では `TIMESTAMP(TARGET_TIME)` で目標列を**明示**してください（例7）。
その列は文字列ではなくDATETIMEである必要があります（例8）。
`'2027-01-01'` のような文字列はセッション設定で解釈が変わるため、FROM_TIMESTAMPでDATETIMEを作って公開します。

以下のTS13_MOTORは2秒単位の観測を使い、値は経過秒の2乗です。
10秒=100、18秒=324、22秒=484、44秒=1936、48秒=2304、50秒=2500です。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYSのBNF](../../../reference/sql/syntax/sample-fill-syntax/)を参照してください。
[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [タグ集合の目標時刻で最も近い観測を選ぶ](#example-1) | 正常系 |
| 2 | [同距離なら過去の観測を選ぶ](#example-2) | 正常系 |
| 3 | [許容差を超えてもタグ行を保持する](#example-3) | 正常系 |
| 4 | [完全一致だけを許可する](#example-4) | 正常系 |
| 5 | [完全一致がなければNULLになる](#example-5) | 正常系 |
| 6 | [タグ集合の目標時刻で元の観測を補間する](#example-6) | 正常系 |
| 7 | [目標のDATETIME列は明示する必要がある](#example-7) | エラー確認 |
| 8 | [文字列を指定時間軸に使えない](#example-8) | エラー確認 |

## 1. タグ集合の目標時刻で最も近い観測を選ぶ {#example-1}

21秒の目標時刻に最も近い実測を探します。
過去の18秒は3秒差、未来の22秒は1秒差なので、22秒の484を選びます。
METADATAから作ったタグ一覧を左に置くため、結果はタグの件数だけ返ります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/tag-targets/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/01.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

結果は**1行**です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:21 | 484 |

## 2. 同距離なら過去の観測を選ぶ {#example-2}

46秒の目標時刻から44秒と48秒は、どちらも2秒差です。
NEARESTは同距離なら過去を選ぶので、44秒の1936になります。
候補が同距離の場合は、この規則に従って選択されます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/tag-targets/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/02.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729246000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

結果は**1行**です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:46 | 1936 |

## 3. 許容差を超えてもタグ行を保持する {#example-3}

60秒に最も近い観測は50秒ですが、10秒差で `TOLERANCE 5s` を超えます。
値はNULLでも、**タグ行は消えません**。
画面上の設備を残し、値だけを「データなし」と表示できます。
許容差を広げると10秒前の値が現在値に見えるため、用途によってはNULLにする方が適切です。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/tag-targets/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/03.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729260000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

結果は**1行**です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:01:00 | NULL |

## 4. 完全一致だけを許可する {#example-4}

`TOLERANCE 0s` は目標時刻と完全に一致する観測だけを許可します。
10秒には実測があり100を返します。
推定を混ぜず、その時刻の実測だけを表示したい場合に使います。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/tag-targets/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/04.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729210000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 0s;
```

結果は**1行**です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:10 | 100 |

## 5. 完全一致がなければNULLになる {#example-5}

同じ `TOLERANCE 0s` で21秒を照会すると、同時刻の観測がないためNULLです。
例1は同じ21秒でも許容差が異なり、484を返しました。
完全一致の実測だけが必要か、近い実測も許可するかを用途に合わせて選んでください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/tag-targets/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/05.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 0s;
```

結果は**1行**です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:21 | NULL |

## 6. タグ集合の目標時刻で元の観測を補間する {#example-6}

同じ21秒をINTERPOLATE JOINで取得すると444です。
18秒の324と22秒の484を結ぶ直線上の21秒を計算します。
例1の484は実測、この444は計算値です。

補間するのは**元の観測の間**です。
SAMPLEバケットの平均を補間する[LINEAR](../linear-gap/)とは別の処理です。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/tag-targets/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/06.json)

```sql
SELECT t.NAME,m.VALUE AS INTERPOLATED_VALUE
FROM (SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main') t TIMESTAMP(TARGET_TIME)
INTERPOLATE JOIN TS13_MOTOR m ON t.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

結果は**1行**です。

| NAME | INTERPOLATED_VALUE |
| --- | --- |
| edu27_main | 444 |

## 7. 目標のDATETIME列は明示する必要がある {#example-7}

派生入力にTARGET_TIMEというDATETIME列があっても、TIMESTAMP()の宣言がなければエラーになります。
列名から時間軸を推測しないためです。
`t TIMESTAMP(TARGET_TIME)` のように、基準時刻に使う列を明示してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/tag-targets/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/07.json)

```sql
SELECT t.NAME FROM (SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA) t NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```

## 8. 文字列を指定時間軸に使えない {#example-8}

`'2027-01-01'` は文字列なので時間軸に使えません。
文字列はセッションの日付形式やタイムゾーン設定によって解釈が変わります。
FROM_TIMESTAMPまたはTO_DATEでDATETIMEを作って公開してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/tag-targets/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/08.json)

```sql
SELECT t.NAME FROM (SELECT NAME,'2027-01-01' AS TARGET_TIME FROM TS13_MOTOR METADATA) t TIMESTAMP(TARGET_TIME) NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
