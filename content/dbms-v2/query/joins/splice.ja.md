---
type: dbms-v2
title: SPLICE JOIN · 2 つの信号の変化時点
weight: 80
toc: true
original: /ja/dbms/time-series-sql/joins/splice/
description: イベントとモーターの信号のどちらかが変わるたびに、両方の最新の状態を表示します。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "モーターの実測値とイベントの照合 · SPLICE" "splice" >}}

グラフで 21 秒を選択すると、同じアラーム 2 が 4 行に現れます。イベントとモーターの **どちらかに新しい記録時刻が現れるたびに**、双方の最後の状態を 1 行に表示するためです。

| 結果の時刻 | この時刻に記録が加わった側 | アラーム ID | モーターの測定時刻 | 値 |
|---:|---|---:|---:|---:|
| 21 秒 | アラーム | 2 | 18 秒 | 324 |
| 22 秒 | モーター | 2 | 22 秒 | 484 |
| 24 秒 | モーター | 2 | 24 秒 | 576 |
| 28 秒 | モーター | 2 | 28 秒 | 784 |

21 秒時点に表示された 324 は 18 秒に測定した値です。30 秒にはアラーム 3 とモーターの測定 111 が同時に記録されるので、その時点からアラーム ID も変わります。この 4 行の元データは [例 3](#example-3) で確認できます。

Machbase 9.0 Standard Edition の SPLICE JOIN は、キーごとに両入力の観測時刻を合わせた時間軸を作ります。どちらかに新しい観測があるたびに、反対側の直近の値と実際の観測時刻も表示します。

同じキー、同じ時刻に両側に 1 件ずつ観測があれば 1 行にまとめます。片側に複数の観測がある場合は[同時刻の扱い](#splice-tie)を確認してください。

アラーム 1 件に 1 行だけ必要なら [ASOF JOIN](/ja/dbms-v2/query/joins/asof/) を使います。SPLICE の結果には同じアラームが複数行現れるため、発生件数は元のアラームデータで数えます。

実習データにはモーターの観測時刻が 18 個、アラームの時刻が 6 個あります。両方にある 10 秒と 30 秒はそれぞれ 1 行にまとまるので、時刻の和集合は `18 + 4 = 22` 行になります（例 1）。

モーターの記録は 0 秒に始まりますが、最初のアラームは 10 秒です。そのため 0、4、8 秒の行ではアラーム側が NULL になります（例 5）。この 3 行を除外すると 19 行になります（例 2）。**19 行はフィルターを適用した結果です。SPLICE の行数はデータによって変わります。**

句の順序と引数の制約は、[時系列 JOIN、TIMESTAMP、TIE の BNF](/ja/dbms-v2/sql/syntax/time-series-join-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認してください。例 1～8 は `setup.sql` を実行してから試します。

[同じ機器の 2 つのセンサーを結合する](#single-key) · [同一キーに観測が集中する場合](#key-cost) · [時間範囲と直前の観測](#splice-range)

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [全変化時点の 22 行を取得する](#example-1) | 正常終了 |
| 2 | [アラームがある区間の 19 行を取得する](#example-2) | 正常終了 |
| 3 | [21 秒のアラームが続く 4 行を確認する](#example-3) | 正常終了 |
| 4 | [モーターの測定がないイベントを調べる](#example-4) | 正常終了 |
| 5 | [最初のアラームより前のモーターの測定](#example-5) | 正常終了 |
| 6 | [最後のアラームと直前のモーターの状態](#example-6) | 正常終了 |
| 7 | [ON のキーに等号が必要な理由](#example-7) | エラーの確認 |
| 8 | [LOG 入力の時間軸が未指定の場合](#example-8) | エラーの確認 |

## 1. 全変化時点の 22 行を取得する {#example-1}

フィルターを指定せずに取得した和集合全体です。最初の 3 行は最初のイベント（10 秒）より前のモーターの測定で、EVENT_ID が NULL です。イベント 1（10 秒）はモーターの測定 104、105、106、107 と対になって 4 行に現れます。10 秒にイベントが発生した後、12、16、18 秒にモーターがさらに 3 回変化したためです。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/splice/01.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は **22 行** です。先頭 8 行を示します。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |


## 2. アラームがある区間の 19 行を取得する {#example-2}

`e.ID IS NOT NULL` により、event のない先頭 3 行を除くと 19 行になります。「イベントが一度でも発生した後」の区間を調べる場合に使います。両側の全区間を確認するなら、例 1 のようにフィルターなしで取得してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/splice/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NOT NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は **19 行** です。先頭 8 行を示します。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |


## 3. 21 秒のアラームが続く 4 行を確認する {#example-3}

アラーム 2（21 秒）だけを取り出すと 4 行になります。先頭のモーターの測定 107 はアラームより 3 秒前の記録です。新しい測定は 108、109、110 です。最後の `WHERE e.ID=2` は結合後の行を絞り込むので、次のアラームまでのモーターの記録が残ります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/splice/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=2 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は **4 行** です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |


## 4. モーターの測定がないイベントを調べる {#example-4}

`m.ID IS NULL` の行は 0 行です。motor は 0 秒から記録され、すべての event 時刻ですでに直前の状態が存在するためです。片側の記録が遅く始まる場合は、その前の区間が NULL になります（例 5）。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/splice/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE m.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は **0 行** です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |


## 5. 最初のアラームより前のモーターの測定 {#example-5}

`e.ID IS NULL` で取得すると、motor だけがある 0、4、8 秒の 3 行が返ります。SPLICE は両側の時刻を合わせるため、片側だけが存在する区間も残します。この 3 行は「まだイベントがなかった」ことを示しています。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/splice/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は **3 行** です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |


## 6. 最後のアラームと直前のモーターの状態 {#example-6}

event 6（60 秒）は 1 行だけです。60 秒以降に motor の観測がないためです。値は最後の motor 観測、50 秒の 2500 を保持しています。10 秒前の値が現在の状態として見えるので、時間軸の末尾では motor 側の時刻も取得し、状態がどれだけ古いかを確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/splice/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=6 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は **1 行** です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 6 | 118 | 2500 |


## 7. ON のキーに等号が必要な理由 {#example-7}

`ON e.VALUE>m.VALUE` のような不等号条件は拒否されます。SPLICE の ON は、どの系列同士を組み合わせるかを決める等価比較である必要があります。値の条件で候補を絞る場合は、右入力サブクエリの WHERE に記述してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/splice/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.VALUE>m.VALUE;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_JOIN_ON_OP).
```


## 8. LOG 入力の時間軸が未指定の場合 {#example-8}

TS13_L と TS13_R は LOG テーブルで、時間軸が自動では決まりません。両側に `TIMESTAMP(TIME)` を指定してください。SPLICE は両入力の時刻を合わせるため、片側だけの指定では足りません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/splice/08.json)

```sql
SELECT l.ID FROM TS13_L l SPLICE JOIN TS13_R r ON l.K=r.K;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```

## 同じ機器の 2 つのセンサーを結合する {#single-key}

[SPLICE 実習ファイル](/assets/dbms-v2/ja/9.0/time-series-sql/splice-key/samples.zip) · [01-setup.sql](/assets/dbms-9.0/time-series-sql/splice-key/01-setup.sql) · [02-single-key.sql](/assets/dbms-9.0/time-series-sql/splice-key/02-single-key.sql) · [05-cleanup.sql](/assets/dbms-9.0/time-series-sql/splice-key/05-cleanup.sql)

例 1〜8 とは独立した実習です。新しい実習用 DB で両テーブル名が未使用か確認します。センサー A と B はどちらも機器 1 を 10 ms 間隔で測定し、B は A より 3 ms 遅れて記録します。

`FROM_TIMESTAMP` に渡す整数の単位はナノ秒です。例えば 10 ms は 10,000,000 ns です。

```sql
CREATE LOG TABLE splice4719_a (k INTEGER, t DATETIME, v INTEGER);
CREATE LOG TABLE splice4719_b (k INTEGER, t DATETIME, v INTEGER);
INSERT INTO splice4719_a VALUES (1, FROM_TIMESTAMP(10000000), 10);
INSERT INTO splice4719_a VALUES (1, FROM_TIMESTAMP(20000000), 20);
INSERT INTO splice4719_b VALUES (1, FROM_TIMESTAMP(13000000), 30);
INSERT INTO splice4719_b VALUES (1, FROM_TIMESTAMP(23000000), 40);
```

● は新しい実測値、括弧内は直前の状態です。最初のイベントではまだ B の測定値がありません。

```text
      10 ms       13 ms       20 ms       23 ms
A      ● 10 ───── (10) ──────  ● 20 ───── (20)
B      NULL        ● 30 ────── (30) ────── ● 40
```

`ON a.k = b.k` で機器を照合し、`TIMESTAMP(t)` で各入力の時間軸を指定します。`event_ns` はこのクエリで両観測のうち新しい時刻をナノ秒で表すために計算した別名です。

```sql
SELECT CASE WHEN b.t IS NULL OR a.t >= b.t THEN TO_TIMESTAMP(a.t)
            ELSE TO_TIMESTAMP(b.t) END AS event_ns,
       TO_TIMESTAMP(a.t) AS a_ns, a.v AS a_val,
       TO_TIMESTAMP(b.t) AS b_ns, b.v AS b_val
FROM splice4719_a a TIMESTAMP(t)
SPLICE JOIN splice4719_b b TIMESTAMP(t) ON a.k = b.k
ORDER BY event_ns;
```

| EVENT_NS | A_NS | A_VAL | B_NS | B_VAL |
| ---: | ---: | ---: | ---: | ---: |
| 10000000 | 10000000 | 10 | NULL | NULL |
| 13000000 | 10000000 | 10 | 13000000 | 30 |
| 20000000 | 20000000 | 20 | 13000000 | 30 |
| 23000000 | 20000000 | 20 | 23000000 | 40 |

20 ms に A は 20 に変わります。B の 30 は 13 ms に測定した値です。`B_NS` は 13,000,000 のままなので観測からの経過時間が分かります。[元の ID と時刻](/ja/dbms-v2/query/provenance/#splice-sources)

次の[検索開始時刻と直前の観測](#splice-range)の違いまで確認したら、この例で作成した 2 つのテーブルだけを削除します。

```sql
DROP TABLE splice4719_a;
DROP TABLE splice4719_b;
```

## 同一キーに観測が集中する場合 {#key-cost}

1 台の機器に観測が集中する場合は、両方のテーブルの機器 ID の型をそろえ、`ON a.k = b.k` のように列を直接比較してください。Machbase 9.0 Standard Edition は条件が合うと右側の観測をキーごとにあらかじめまとめ、同じキーを繰り返し比較するコストを抑えます。SQL にオプションを追加する必要はありません。

以下は単一キー最適化の適用条件です。その他の結合条件については [SPLICE 構文](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#splice-key)を参照してください。

- 最初の JOIN で同じ型の列を 1 組だけ `=` で結びます。`ON b.k = a.k` のように順序を逆にしても構いません。
- 両入力で既定のクロックを使います。`TIMESTAMP(t)` は時間軸の列指定なので、既定のクロックと併用できます。

| キーの種類 | 最適化の対象型 |
|---|---|
| 符号付き整数 | `SHORT`, `INTEGER`, `LONG` |
| 符号なし整数 | `USHORT`, `UINTEGER`, `ULONG` |
| 文字列、日時、アドレス | `VARCHAR`, `DATETIME`, `IPV6` |

複合条件、計算式のキー、明示的な SOURCE ID やクロック設定、`WITH PROVENANCE` では通常の比較処理を使います。工場ごとに機器番号が重複する場合は `ON a.factory_id = b.factory_id AND a.device_id = b.device_id` のように必要な条件をすべて残します。[性能の確認](/ja/dbms-v2/operations/tuning/performance-query-tuning/#splice-cost)

SPLICE JOIN の単一キー最適化は左右で同じ型が必要です。[INTERPOLATE JOIN の混合整数キー](/ja/dbms-v2/query/joins/interpolate/#integer-keys)には別の条件があります。

### 一致するキーがない場合と NULL {#missing-matches-and-nulls}

一方の入力が空、または反対側に同じキーがない場合は、元の各行を残して反対側の列を NULL にします。ハッシュが同じでも実際の値が異なるキーは区別します。

キーまたは時刻が NULL の行は反対側が NULL のまま残り、後続イベントに値を引き継ぎません。キーと時刻が有効で測定値だけが NULL なら、その NULL が最新の状態として引き継がれることがあります。

## 同時刻に複数の観測がある場合 {#splice-tie}

[04-tie.sql](/assets/dbms-9.0/time-series-sql/splice-key/04-tie.sql) · [期待結果](/assets/dbms-9.0/time-series-sql/splice-key/expected.json)

このファイルは専用のテーブルを 2 つ用意し、検索後に削除します。10 ns の左側の ID は 1、2、右側は 101、102、103 です。20 ns には左側の ID 10 が加わります。

| 代表の選択 | 左 ID | 右 ID |
|---|---|---|
| `FIRST` | `TIE LEFT FIRST BY L.ID` → 1 | `TIE RIGHT FIRST BY R.ID` → 101 |
| `LAST` | `TIE LEFT LAST BY L.ID` → 2 | `TIE RIGHT LAST BY R.ID` → 103 |

```sql
SELECT L.ID AS LI, R.ID AS RI
FROM T4373_SPP_L L TIMESTAMP(TM)
SPLICE JOIN T4373_SPP_R R TIMESTAMP(TM)
ON L.K=R.K
TIE LEFT FIRST BY L.ID
TIE RIGHT FIRST BY R.ID;
```

| LI | RI |
| ---: | ---: |
| 1 | 101 |
| 2 | 102 |
| 1 | 103 |
| 10 | 101 |

表は組み合わせを説明するための順序です。表示順が重要なら最後に `ORDER BY` を指定します。

1. 10 ns では左右の ID の昇順で (1, 101)、(2, 102) を組み合わせます。
2. 残った右の 103 には `TIE LEFT FIRST` で選んだ左の 1 を付けます。
3. 20 ns では `TIE RIGHT FIRST` で選んだ右の 101 を引き継ぎます。`TIE RIGHT LAST BY R.ID` なら 103 です。

`LAST` は代表値を選び、組み合わせの順序は変えません。代表値を選ぶ時刻のグループ内で `BY` キーの組は NULL を含まず、一意である必要があります。既定の `ERROR` は、必要な代表値が一意に決まらない場合に発生します。

`ERR-02391` の `left input` または `right input` で対象を確認します。`TIE LEFT FIRST BY L.ID` や `TIE RIGHT LAST BY R.ID` を指定します。両側で必要なら両方を使います。 [同順位の解消方法](/ja/dbms-v2/troubleshooting/tie-conflict/#tie-policies)

## 照会の開始時刻と直前の観測 {#splice-range}

[2 つのセンサーの例](#single-key)で 20 ms 以降の状態を表示するとします。全履歴を結合してからイベント時刻で絞ると、20 ms の A は 20、B は 30 です。両側の入力から先に 20 ms より前の行を除くと、13 ms の B の観測がなくなり、B は NULL になります。

最終 `WHERE` は結合結果に適用されます。`b.t` を 20 ms 以上に制限すると、20 ms の行も `b.t` が 13 ms のため除外されます。`OR b.t IS NULL` を追加しても範囲外の実時刻 13 ms は条件を満たしません。[範囲探索の確認](/ja/dbms-v2/operations/tuning/performance-query-tuning/#splice-plan)
