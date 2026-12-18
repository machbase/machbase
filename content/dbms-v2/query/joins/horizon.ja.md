---
type: dbms-v2
title: HORIZON JOIN · 複数時点の状態の比較
weight: 60
toc: true
original: /ja/dbms/time-series-sql/joins/horizon/
description: アラームの前後の状態を等間隔で比べます。オフセットごとに、その時点までの最後の測定を探し直します。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "モーターの実測値とイベントの照合 · HORIZON" "horizon" >}}

グラフで **21 秒** のアラームを選択します。アラームの 1 分前、発生時、1 分後の 3 つの時刻を作り、それぞれの時点までの最後の実測値を探します。

| アラームからのオフセット | 検索基準時刻 | 選ばれた実測値 | 測定から検索基準時刻までの時間 |
|---|---:|---|---|
| −1 分 | −39 秒 | なし | 最初の測定より前 |
| 0 | 21 秒 | 18 秒の 324 | 3 秒 |
| +1 分 | 81 秒 | 50 秒の 2500 | 31 秒 |

−39 秒は実習の基準時刻より 39 秒前を指します。`+1m` を指定しても **81 秒時点の新しい実測値** が作られるわけではありません。最終測定後も設備が同じ状態だったかどうかは、この結果だけでは分かりません。

アラームの 1 分前、発生時、1 分後の状態を 1 回のクエリで比較できます。HORIZON JOIN はイベント時刻に複数のオフセットを加え、**得られた時刻ごとに [ASOF](/ja/dbms-v2/query/joins/asof/) を実行します**。

`LIST(-1m, 0, 1m) AS h` ではイベントごとに 3 行、6 件なら計 18 行になります。`h.offset` はナノ秒単位の整数、`h.timestamp` は計算後の検索基準時刻です。元のイベント時刻もそのまま残ります。

正のオフセットにも ASOF が適用され、**検索基準時刻と同時刻か、それ以前** の測定を選びます。古すぎる測定を除くには、各 HORIZON JOIN に[許容差](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#horizon)を指定します。判定の基準はオフセットを加えた後の時刻です。上の例で許容差が 5 秒なら、21 秒の選択は残ります。81 秒では 31 秒差のため NULL になります。候補がない場合もオフセットの行は残り、右側だけが NULL になります。

オフセットの指定方法は 2 つあります。

| 形式 | 説明 |
|---|---|
| `LIST(-1s, 0, 1s)` | 直接列挙します。重複のない昇順で指定します（例7）。 |
| `RANGE FROM -1s TO 4s STEP 2s` | FROMからSTEPずつ増やし、TO以下の最後の値まで生成します。 |

RANGEの次の値がTOを超えたら生成を止めます。上の例は−1秒、1秒、3秒で、 次の5秒はTOの4秒を超えるため含まれません（例2）。

単位は `ns`、`us`、`ms`、`s`、`m`、`h`、`d` です。 長さが一定でない月や年、週単位、複合オフセットは使えません（例8）。 タイムゾーンを変更するための機能ではありません。

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](/ja/dbms-v2/sql/syntax/time-series-join-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

`ERR-02391` の場合は各オフセットで選んだ時刻を確認します。候補を区別する一意なキーを `TIE FIRST BY` または `TIE LAST BY` で指定します。 [同順位の解消方法](/ja/dbms-v2/troubleshooting/tie-conflict/#tie-policies)

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [共通データの前・現在・後を取得する](#example-1) | 正常終了 |
| 2 | [RANGEはTO以下の最後の値で止まる](#example-2) | 正常終了 |
| 3 | [イベント時刻の 1 点だけを指定](#example-3) | 正常終了 |
| 4 | [秒単位で前後の状態を比較する](#example-4) | 正常終了 |
| 5 | [FROM と TO が同じ 1 点を指定](#example-5) | 正常終了 |
| 6 | [一定間隔で両端を含める](#example-6) | 正常終了 |
| 7 | [降順のLISTは指定できない](#example-7) | エラーの確認 |
| 8 | [HORIZONに月単位は指定できない](#example-8) | エラーの確認 |

## 1. 共通データの前・現在・後を取得する {#example-1}

オフセット−1分、0、+1分でイベントごとに3行、合計18行になります。 21秒のイベントの照会時刻は−39秒、21秒、81秒です。 −39秒以前の観測はなくNULL、21秒では18秒の324、81秒では最後の50秒の2500を選びます。 QUERY_SとMOTOR_Sを並べると、照会時刻と実際に選ばれた観測時刻の違いを確認できます。 81秒で50秒の値を取得するように、遠いオフセットではかなり古い値を選ぶことがあります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/01.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/horizon/01.json)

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

`RANGE FROM -1s TO 4s STEP 2s` が作るオフセットは −1 秒、1 秒、3 秒です。次の 5 秒は `TO` の 4 秒を超えるため除外され、4 秒もオフセットには含まれません。10 秒のイベントでは、9 秒、11 秒、13 秒の各時点で 8 秒（64）、10 秒（100）、12 秒（144）が選ばれます。`TO` を含めるには、`STEP` でちょうどそこに到達するように値を調整してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/02.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/horizon/02.json)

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


## 3. イベント時刻の 1 点だけを指定 {#example-3}

`LIST(0)` のオフセットは 1 つです。イベントごとに 1 行、計 6 行が返り、[ASOF の例 4](/ja/dbms-v2/query/joins/asof/#example-4) と同じ結果になります。HORIZON にオフセット 0 だけを指定すれば ASOF と同じになるので、比較の基準を用意するときに便利です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/03.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/horizon/03.json)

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

オフセットを −1 秒、0、+1 秒に狭めます。10 秒のイベントでは、9 秒時点で 8 秒の 64、10 秒時点で 100、11 秒時点でも **100** です。11 秒に新たな測定はなく、次の測定は 12 秒だからです。オフセットを加えても、その間に測定がなければ値は変わりません。同じ値が続いたらまず `MOTOR_S` で新しい測定があったかを確認し、必要に応じて収集周期に合わせて比較間隔を広げます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/04.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/horizon/04.json)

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


## 5. FROM と TO が同じ 1 点を指定 {#example-5}

`RANGE FROM 1s TO 1s STEP 1s` は1秒のオフセットだけを生成し、結果は6行です。 FROMとTOが同じなら `LIST(1s)` と同じになります。 46秒のイベントは47秒で照会し、44秒の1936を選びます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/05.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/horizon/05.json)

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

`RANGE FROM -2s TO 2s STEP 2s` は−2秒、0、2秒で、両端が含まれます。 FROMにSTEPを加えるとTOへちょうど到達するため、例2とは異なり上限も生成されます。 10秒のイベントは8秒、10秒、12秒で、それぞれ64、100、144を選びます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/06.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/horizon/06.json)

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

`LIST(1s,0)` は降順なので拒否されます。 LISTは重複のない昇順で指定してください。正しい指定は `LIST(0,1s)` です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/07.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/horizon/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1s,0) AS h;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_HORIZON_ORDER).
```


## 8. HORIZONに月単位は指定できない {#example-8}

月ごとに長さが異なるため、`1mo` は固定オフセットに指定できません。単位には `ns`、`us`、`ms`、`s`、`m`、`h`、`d` のいずれか 1 つを使います。ちょうど 30 日後を比較するには `30d` を使ってください。暦上の翌月の同じ日とはずれる場合があります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/horizon/08.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/horizon/08.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1mo) AS h;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2382 - Invalid HORIZON offset. Use a signed literal with one unit (ns, us, ms, s, m, h, d), or 0 without a unit.
```
