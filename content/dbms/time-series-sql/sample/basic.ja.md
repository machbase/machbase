---
type: docs
title: '13.3.1 時間区間ごとに集計する'
weight: 10
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/basic/
---

{{< dbms_since "v8.9.0" >}}

1秒ごとのセンサー値を1年分そのまま取得すると、数千万行になります。
SAMPLE BYは時間軸を一定のバケットに分け、「1分ごとの平均」「1時間ごとの最大値」にまとめます。
AVG、MIN、MAX、SUM、COUNTなどで集計でき、SELECTで指定した時刻は各バケットの開始時刻になります。
集計しない系列キーは、系列を分離するために使われます。

TS13_FILLのAには0、2、5秒に20、24、30の観測があります。
バケットは開始を含み終了を含まない `[開始, 終了)` です。
2秒間隔なら5秒の観測は `[4,6)` に入り、出力時刻は観測の5秒ではなくバケット開始の4秒になります。
以下では間隔と集計関数を変えて確かめます。

## 間隔

単位はns/us/ms/s/m/h/d/w/mo/yです。数値と単位を続けて `1s`、`15m`、`1mo` のように指定します。
間隔は正の値で、単位は1つです。SAMPLE BYの間隔とFILLの最大期間は別の引数です。
月と年の間隔は固定秒数としては扱いません。

TAGの既定の時間軸はBASETIMEです。LOGと派生入力では `TIMESTAMP(TM)` でDATETIMEの軸を指定します。
WHEREは集計前、FILLは集計後に適用します。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYSのBNF](../../../reference/sql/syntax/sample-fill-syntax/)を参照してください。
[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [共通データの観測があるバケットだけを返す](#example-1) | 正常系 |
| 2 | [COUNTで観測数を数える](#example-2) | 正常系 |
| 3 | [2秒バケットで集計する](#example-3) | 正常系 |
| 4 | [すべての観測を10秒バケットにまとめる](#example-4) | 正常系 |
| 5 | [バケットごとの合計を求める](#example-5) | 正常系 |
| 6 | [装置ごとにバケットを分ける](#example-6) | 正常系 |
| 7 | [間隔に0は指定できない](#example-7) | エラー確認 |
| 8 | [数値と単位を離して指定できない](#example-8) | エラー確認 |

## 1. 共通データの観測があるバケットだけを返す {#example-1}

1秒間隔なので、観測がある0、2、5秒だけが3行で返ります。
FILLを指定していないため、観測のない1、3、4秒は行自体が作られません。
各バケットに観測は1つだけで、AVGは元の値と同じです。
空の区間も0や直前値で埋めるには[FILL](../fill/)を使ってください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/basic/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/basic/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は**3行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |

## 2. COUNTで観測数を数える {#example-2}

同じ1秒バケットにCOUNTを適用すると、3バケットとも1になります。
各バケットに元の観測が1件ずつ入ったことを示します。
AVGやMAXだけでは計算の根拠となった件数が分かりません。
観測が少ない区間を探すときはCOUNTも取得してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/basic/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/basic/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,COUNT(*) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は**3行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 1 |
| A | 2 | 1 |
| A | 5 | 1 |

## 3. 2秒バケットで集計する {#example-3}

2秒間隔では `[0,2)`、`[2,4)`、`[4,6)` のバケットになります。
5秒の観測は `[4,6)` に入り、BUCKETは5ではなく**4**です。
出力時刻は実測時刻ではなく区間の開始時刻です。
チャートの横軸に使う場合も、この違いに注意してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/basic/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/basic/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は**3行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |

## 4. すべての観測を10秒バケットにまとめる {#example-4}

10秒間隔では3件すべてが `[0,10)` に入り、1行になります。
値は `(20 + 24 + 30) / 3 = 24.66666667` です。
間隔を広げると行数は減りますが、区間内の変化は平均に混ざって見えなくなります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/basic/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/basic/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 10s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は**1行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 24.66666667 |

## 5. バケットごとの合計を求める {#example-5}

2秒バケットにSUMを適用しても、例3のAVGと同じ20、24、30になります。
各バケットに観測が1件だけで、合計と平均が一致するためです。
違いは1バケットに複数の観測がある場合に現れます。
集計関数を選ぶ前に、例2のCOUNTでバケット内の件数を確認してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/basic/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/basic/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,SUM(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は**3行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |

## 6. 装置ごとにバケットを分ける {#example-6}

NAMEは集計対象ではなく系列キーなので、AとBのバケットは混ざりません。
Aは0、2、5秒の3行、Bは1、4秒の2行で、合計5行です。
系列ごとに観測があるバケットだけが返るため、Aには1秒、Bには0秒の行がありません。
装置ごとに共通のバケット集合を用意するには、[FILL](../fill/)と
[EXPECT KEYS](../../sampling-advanced/)を使ってください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/basic/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/basic/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は**5行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |

## 7. 間隔に0は指定できない {#example-7}

間隔は0より大きい値が必要です。`0s` は幅がなく区間を作れないため拒否されます。
エラーメッセージには、利用できる単位と指定例も表示されます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/basic/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/basic/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 0s
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2380 - SAMPLE BY requires a positive interval with one unit: ns, us, ms, s, m, h, d, w, mo, or y. Examples: 1ns, 1mo.
```

## 8. 数値と単位を離して指定できない {#example-8}

数値と単位は続けて記述します。`1 s` のように空白を入れると、1つの間隔として解釈されません。
`1s`、`15m`、`1mo` のように指定してください。診断は例7と同じです。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/basic/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/basic/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1 s
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2380 - SAMPLE BY requires a positive interval with one unit: ns, us, ms, s, m, h, d, w, mo, or y. Examples: 1ns, 1mo.
```
