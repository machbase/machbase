---
type: docs
title: '14.1.6 HORIZON JOIN: 複数のオフセット時刻で取得する'
weight: 60
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/horizon/
---

{{< dbms_since "v9.0.0" >}}

「アラームの1分前、発生時、1分後の状態を並べて比較したい」という処理を1回の問い合わせで行えます。
HORIZON JOINはイベントごとに複数の時間オフセットを加えて照会時刻を作り、
**各照会時刻で[ASOF](../asof/)を実行**します。

`LIST(-1m, 0, 1m) AS h` はイベントごとに3行を作るため、6イベントなら結果は18行です。
`h.offset` はナノ秒整数、`h.timestamp` は計算した照会時刻です。元のイベント時刻は変わりません。

未来のオフセットでもASOFを使い、その照会時刻以前の状態を取得します。
+1分の指定は、必ずしも1分後に測定された値を取得するという意味ではありません。
候補がなくてもオフセット行は残り、右側だけがNULLになります。

オフセットには次の2形式があります。

| 形式 | 説明 |
|---|---|
| `LIST(-1s, 0, 1s)` | 直接列挙します。重複のない昇順で指定します（例7）。 |
| `RANGE FROM -1s TO 4s STEP 2s` | FROMからSTEPずつ増やし、TO以下の最後の値まで生成します。 |

RANGEの次の値がTOを超えたら生成を止めます。上の例は−1秒、1秒、3秒で、
次の5秒はTOの4秒を超えるため含まれません（例2）。

単位は `ns`、`us`、`ms`、`s`、`m`、`h`、`d` です。
長さが一定でない月や年、週単位、複合オフセットは使えません（例8）。
タイムゾーンを変更するための機能ではありません。

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](../../../reference/sql/syntax/time-series-join-syntax/)
を参照してください。[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

`ERR-02391` の場合は各オフセットで選んだ時刻を確認します。候補を区別する一意なキーを `TIE FIRST BY` または `TIE LAST BY` で指定します。
[同順位の解消方法](../../../troubleshooting/tie-conflict/#tie-policies)

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [共通データの前・現在・後を取得する](#example-1) | 正常系 |
| 2 | [RANGEはTO以下の最後の値で止まる](#example-2) | 正常系 |
| 3 | [現在時刻の1点を取得する](#example-3) | 正常系 |
| 4 | [秒単位で前後の状態を比較する](#example-4) | 正常系 |
| 5 | [FROMとTOが同じ1点を指定する](#example-5) | 正常系 |
| 6 | [一定間隔で両端を含める](#example-6) | 正常系 |
| 7 | [降順のLISTは指定できない](#example-7) | エラー確認 |
| 8 | [HORIZONに月単位は指定できない](#example-8) | エラー確認 |

## 1. 共通データの前・現在・後を取得する {#example-1}

オフセット−1分、0、+1分でイベントごとに3行、合計18行になります。
21秒のイベントの照会時刻は−39秒、21秒、81秒です。
−39秒以前の観測はなくNULL、21秒では18秒の324、81秒では最後の50秒の2500を選びます。
QUERY_SとMOTOR_Sを並べると、照会時刻と実際に選ばれた観測時刻の違いを確認できます。
81秒で50秒の値を取得するように、遠いオフセットではかなり古い値を選ぶことがあります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 h.offset AS OFFSET_NS,CAST((TO_TIMESTAMP(h.timestamp)-1798729200000000000)/1000000000 AS LONG) AS QUERY_S,
 CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(-1m,0,1m) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

結果は**18行**です。先頭8行を示します。

| EVENT_ID | EVENT_S | OFFSET_NS | QUERY_S | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- | --- |
| 1 | 10 | -60000000000 | -50 | NULL | NULL |
| 1 | 10 | 0 | 10 | 10 | 100 |
| 1 | 10 | 60000000000 | 70 | 50 | 2500 |
| 2 | 21 | -60000000000 | -39 | NULL | NULL |
| 2 | 21 | 0 | 21 | 18 | 324 |
| 2 | 21 | 60000000000 | 81 | 50 | 2500 |
| 3 | 30 | -60000000000 | -30 | NULL | NULL |
| 3 | 30 | 0 | 30 | 30 | 900 |

## 2. RANGEはTO以下の最後の値で止まる {#example-2}

`RANGE FROM -1s TO 4s STEP 2s` は−1秒、1秒、3秒の3オフセットを生成します。
次の5秒はTOの4秒を超えるため、TOが4秒でも4秒のオフセット自体はありません。
10秒のイベントは9秒、11秒、13秒で照会し、それぞれ8秒（64）、10秒（100）、12秒（144）を選びます。
TOを含めたい場合は、STEPでちょうど到達する値を指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/02.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM -1s TO 4s STEP 2s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

結果は**18行**です。先頭8行を示します。

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | -1000000000 | 64 |
| 1 | 1000000000 | 100 |
| 1 | 3000000000 | 144 |
| 2 | -1000000000 | 324 |
| 2 | 1000000000 | 484 |
| 2 | 3000000000 | 576 |
| 3 | -1000000000 | 784 |
| 3 | 1000000000 | 900 |

## 3. 現在時刻の1点を取得する {#example-3}

`LIST(0)` はオフセットが1つなので、イベントごとに1行、合計6行になります。
結果は[ASOFの例4](../asof/#example-4)と同じです。
オフセット0だけのHORIZONはASOFと等しく、比較の基準として使えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/03.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(0) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

結果は**6行**です。

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 0 | 100 |
| 2 | 0 | 324 |
| 3 | 0 | 900 |
| 4 | 0 | 1444 |
| 5 | 0 | 1936 |
| 6 | 0 | 2500 |

## 4. 秒単位で前後の状態を比較する {#example-4}

オフセットを−1秒、0、+1秒に縮めています。
10秒のイベントでは、9秒で8秒の64、10秒で100、11秒でも**100**を取得します。
11秒には新しい観測がなく、次の観測が12秒だからです。
オフセットを加えても、その間に観測がなければ値は変わりません。
前後を比較する際は、実際の収集周期も考慮してオフセットを選んでください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/04.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(-1s,0,1s) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

結果は**18行**です。先頭8行を示します。

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | -1000000000 | 64 |
| 1 | 0 | 100 |
| 1 | 1000000000 | 100 |
| 2 | -1000000000 | 324 |
| 2 | 0 | 324 |
| 2 | 1000000000 | 484 |
| 3 | -1000000000 | 784 |
| 3 | 0 | 900 |

## 5. FROMとTOが同じ1点を指定する {#example-5}

`RANGE FROM 1s TO 1s STEP 1s` は1秒のオフセットだけを生成し、結果は6行です。
FROMとTOが同じなら `LIST(1s)` と同じになります。
46秒のイベントは47秒で照会し、44秒の1936を選びます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/05.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM 1s TO 1s STEP 1s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

結果は**6行**です。

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 1000000000 | 100 |
| 2 | 1000000000 | 484 |
| 3 | 1000000000 | 900 |
| 4 | 1000000000 | 1764 |
| 5 | 1000000000 | 1936 |
| 6 | 1000000000 | 2500 |

## 6. 一定間隔で両端を含める {#example-6}

`RANGE FROM -2s TO 2s STEP 2s` は−2秒、0、2秒で、両端が含まれます。
FROMにSTEPを加えるとTOへちょうど到達するため、例2とは異なり上限も生成されます。
10秒のイベントは8秒、10秒、12秒で、それぞれ64、100、144を選びます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/06.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM -2s TO 2s STEP 2s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

結果は**18行**です。先頭8行を示します。

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | -2000000000 | 64 |
| 1 | 0 | 100 |
| 1 | 2000000000 | 144 |
| 2 | -2000000000 | 324 |
| 2 | 0 | 324 |
| 2 | 2000000000 | 484 |
| 3 | -2000000000 | 784 |
| 3 | 0 | 900 |

## 7. 降順のLISTは指定できない {#example-7}

`LIST(1s,0)` は降順なので拒否されます。
LISTは重複のない昇順で指定してください。正しい指定は `LIST(0,1s)` です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1s,0) AS h;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_HORIZON_ORDER).
```

## 8. HORIZONに月単位は指定できない {#example-8}

`1mo` は月ごとに長さが異なり、固定オフセットとして使えないため拒否されます。
`ns`、`us`、`ms`、`s`、`m`、`h`、`d` のいずれか1単位で指定します。
必要に応じて `30d` のような固定期間を使ってください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/08.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1mo) AS h;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2382 - Invalid HORIZON offset. Use a signed literal with one unit (ns, us, ms, s, m, h, d), or 0 without a unit.
```
