---
type: docs
title: '13.3.5 ALIGN TOとタイムゾーン'
weight: 50
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/alignment/
---

{{< dbms_since "v8.9.0" >}}

日別集計では、最初に**1日がいつ始まるか**を決めます。
ソウルの午前0時とバンコクの午前0時は同じ瞬間ではありません。
同じデータでも、どちらを境界にするかで結果が変わります。ALIGN TOはこのバケットの原点を指定します。

既定のCALENDARは**セッションのUTCオフセット**を使うため、接続クライアントの設定によって結果が変わります。
実行環境によらず同じ境界を得るには、`ALIGN TO CALENDAR TIME ZONE 'UTC'` のように地域を明示してください。
バッチ集計やレポートでは、明示しておくと基準が安定します。

TIME ZONEが変更するのは**バケット境界だけ**です。
WHEREの日付文字列の解釈や、結果DATETIMEの表示タイムゾーンは変えません。3つは別の設定です。

ソウルの午前0時はUTCの前日15時、バンコクの午前0時は前日17時です。
日単位の集計は地域によって変わります。一方、両地域のオフセット差は整数時間なので、
1時間バケットの境界は一致する場合があります。短い間隔ではタイムゾーンの影響が小さくなることがあります。

| 指定 | バケットの原点 |
|---|---|
| `ALIGN TO CALENDAR TIME ZONE '地域'` | その地域の暦境界（午前0時、正時など） |
| `... WITH OFFSET '00:30'` | 暦境界を30分移動 |
| `ALIGN TO FIRST OBSERVATION` | **系列ごと**の最小観測時刻 |

FIRST OBSERVATIONでは系列ごとに原点が異なり、バケット時刻がずれます（例6）。
複数設備を同じ時間軸で比較するにはCALENDARを使ってください。
最初の観測は物理的な入力順ではなく、WHERE通過後の最小観測時刻です。
FIRST OBSERVATIONと明示的なFROM/TOは併用できません。

CALENDARでFROMを明示すると、その時刻が**出力開始かつバケット原点**になります（例7）。
暦境界とは異なる原点が必要な場合に使います。

地域の暦の1日は常に24時間ではなく、夏時間の切り替え日は23時間や25時間になります（例8、9）。
MAX AGEとMAX GAPの `1d` は固定24時間なので、地域の暦日とは区別してください。

TIME ZONEには製品に含まれるIANA地域名を指定します。
例ではAsia/Seoul、Asia/Bangkok、Europe/Berlin、UTCを使います。
`'+09:00'` のような数値オフセットは地域名ではなく、指定できません（例10）。
夏時間の情報を持たないため、暦境界の指定には使えません。
境界を一定量移動する場合はWITH OFFSETを使います。

以下の1日バケットの時刻は絶対ナノ秒で表示します。地域ごとの午前0時の違いを数値で比較できます。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYSのBNF](../../../reference/sql/syntax/sample-fill-syntax/)を参照してください。
[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [UTCの午前0時を基準にする](#example-1) | 正常系 |
| 2 | [ソウルの午前0時を基準にする](#example-2) | 正常系 |
| 3 | [バンコクの午前0時を基準にする](#example-3) | 正常系 |
| 4 | [OFFSETで午前0時の境界を30分ずらす](#example-4) | 正常系 |
| 5 | [暦境界で共通の2秒バケットを作る](#example-5) | 正常系 |
| 6 | [系列ごとの最初の観測で2秒バケットを作る](#example-6) | 正常系 |
| 7 | [FROMで1秒を原点とする2秒軸を指定する](#example-7) | 正常系 |
| 8 | [夏時間への移行で1日が23時間になる](#example-8) | 正常系 |
| 9 | [夏時間の終了で1日が25時間になる](#example-9) | 正常系 |
| 10 | [数値オフセットをTIME ZONE名に指定できない](#example-10) | エラー確認 |
| 11 | [OFFSETに無効な時刻形式は指定できない](#example-11) | エラー確認 |

## 1. UTCの午前0時を基準にする {#example-1}

`TIME ZONE 'UTC'` の1日バケットは、UTCの午前0時が境界です。
実習の基準時刻は2027-01-01 00:00 +09:00で、UTCでは2026-12-31 15時です。
バケット開始は2026-12-31 00:00 UTC、`1798675200000000000` になります。
18観測がすべてこの1日に入り、以下の例との比較基準になります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/01.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY BUCKET;
```

結果は**1行**です。

| BUCKET_NS | N |
| --- | --- |
| 1798675200000000000 | 18 |

## 2. ソウルの午前0時を基準にする {#example-2}

Asia/Seoulではバケット開始が `1798729200000000000` になります。
例1より15時間後で、実習の基準時刻と一致します。
同じデータでも1日の始点が変わり、地域ごとに日別集計の答えが変わる理由が分かります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/02.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul'
) s ORDER BY BUCKET;
```

結果は**1行**です。

| BUCKET_NS | N |
| --- | --- |
| 1798729200000000000 | 18 |

## 3. バンコクの午前0時を基準にする {#example-3}

Asia/Bangkok（UTC+7）の午前0時の境界は `1798650000000000000` です。
午前0時になる瞬間がソウルより2時間後なので、基準時刻を含むバケットはソウル基準より22時間前から始まります。
レポートでいう1日がどの地域を基準とするか、あらかじめ決めてください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/03.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Bangkok'
) s ORDER BY BUCKET;
```

結果は**1行**です。

| BUCKET_NS | N |
| --- | --- |
| 1798650000000000000 | 18 |

## 4. OFFSETで午前0時の境界を30分ずらす {#example-4}

`WITH OFFSET '00:30'` はソウルの境界を30分後に移動します。
1日の開始が00:30になり、基準時刻の00:00は**前日の00:30に始まるバケット**に入ります。
開始値は例2より23時間30分前の `1798644600000000000` です。
交代勤務が00:30に始まる工場など、業務上の1日が午前0時から始まらない場合に使えます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/04.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR WHERE NAME='edu27_main'
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul' WITH OFFSET '00:30'
) s ORDER BY BUCKET;
```

結果は**1行**です。

| BUCKET_NS | N |
| --- | --- |
| 1798644600000000000 | 18 |

## 5. 暦境界で共通の2秒バケットを作る {#example-5}

AとBを2秒バケットで集計します。
CALENDARなので両系列が同じ境界の0、2、4秒を使います。
Aは0、2、4秒に20、24、30、Bは0、4秒に10、16です。
バケット時刻がそろっているため、2つの設備を同じ時点で比較できます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は**5行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |
| B | 0 | 10 |
| B | 4 | 16 |

## 6. 系列ごとの最初の観測で2秒バケットを作る {#example-6}

`ALIGN TO FIRST OBSERVATION` に変えると結果が変わります。
Aの最初の観測は0秒で、バケットは例5と同じ0、2、4秒です。
Bの最初の観測は1秒なので、バケットは**1秒と3秒**になります。

系列ごとに原点が違うと、バケット時刻がずれて直接比較できません。
複数設備の比較にはCALENDAR、1設備の稼働開始から区間を数える場合はFIRST OBSERVATIONを使います。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 2s   ALIGN TO FIRST OBSERVATION
) s ORDER BY NAME,B;
```

結果は**5行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |
| B | 1 | 10 |
| B | 3 | 16 |

## 7. FROMで1秒を原点とする2秒軸を指定する {#example-7}

FROMを1秒にすると、原点が1秒となり `[1,3)`、`[3,5)`、`[5,7)` に分かれます。
`[1,3)` には2秒の観測が入り24、`[3,5)` は空でNULL、`[5,7)` は5秒の30になります。
0秒の観測は原点より前なので出力されません。
暦境界とは異なる原点が必要な場合は、このようにFROMで直接指定できます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729207000000000) FILL(NULL) ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は**3行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | 24 |
| A | 3 | NULL |
| A | 5 | 30 |

## 8. 夏時間への移行で1日が23時間になる {#example-8}

Europe/Berlinの春の夏時間移行を確認します。
バケット開始時刻の差は、最初の1日が86400秒（24時間）、次が82800秒、つまり**23時間**です。
時計を1時間進めるため、その暦日は短くなります。
日別集計の分母を常に24時間とすると、この日の計算を誤ります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/08.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_CAL TIMESTAMP(TIME)
 WHERE TIME>=FROM_TIMESTAMP(1711670400000000000) AND TIME<FROM_TIMESTAMP(1712016000000000000)
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Europe/Berlin'
) s ORDER BY BUCKET;
```

結果は**3行**です。

| BUCKET_NS | N |
| --- | --- |
| 1711753200000000000 | 1 |
| 1711839600000000000 | 1 |
| 1711922400000000000 | 1 |

## 9. 夏時間の終了で1日が25時間になる {#example-9}

秋の切り替えでは逆に90000秒、つまり**25時間**の1日になります。
時計を1時間戻し、同じ時刻を2度通るためです。
暦に基づく集計にはALIGN TO CALENDARを使います。
正確な24時間単位が必要な場合は、固定期間を使う方法を選んでください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/09.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/09.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_CAL TIMESTAMP(TIME)
 WHERE TIME>=FROM_TIMESTAMP(1729814400000000000) AND TIME<FROM_TIMESTAMP(1730160000000000000)
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Europe/Berlin'
) s ORDER BY BUCKET;
```

結果は**3行**です。

| BUCKET_NS | N |
| --- | --- |
| 1729893600000000000 | 1 |
| 1729980000000000000 | 1 |
| 1730070000000000000 | 1 |

## 10. 数値オフセットをTIME ZONE名に指定できない {#example-10}

`'+09:00'` は地域名ではなく数値オフセットなので拒否されます。
夏時間の切り替え情報がなく、暦境界を決める指定には使えません。
`'Asia/Seoul'` のようなIANA地域名、または `'UTC'` を使ってください。
境界を一定量動かすにはWITH OFFSETを指定します。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/10.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/10.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE '+09:00'
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2229 - Invalid argument value for function (TIME ZONE).
```

## 11. OFFSETに無効な時刻形式は指定できない {#example-11}

OFFSETには、有効なHH:MI形式で境界の移動量を指定します。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/alignment/11.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/11.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR WITH OFFSET '25:00'
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2229 - Invalid argument value for function (SAMPLE WITH OFFSET).
```
