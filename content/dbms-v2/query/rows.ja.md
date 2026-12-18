---
type: dbms-v2
title: ROWS · 移動平均と累積集計
weight: 60
toc: true
original: /ja/dbms/time-series-sql/rows/
description: 同じパーティション内で現在行の位置によって計算範囲がどう変わるかを確認します。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "rows" "先行行数による移動合計の変化" >}}

ある行の合計や平均を計算するときに含める行の範囲を **フレーム** と呼びます。上のグラフでは `TS13_SUB` の 8 行を使います。現在の ID を 3 にして、先行行数を変えてみてください。

| 先行行数 | フレーム内の ID | 計算した合計 |
|---:|---|---|
| 1 | 2, 3 | 2 + 7 = 9 |
| 2 | 1, 2, 3 | 4 + 2 + 7 = 13 |
| 3 | 0, 1, 2, 3 | 0 + 4 + 2 + 7 = 13 |
| 7 | 0, 1, 2, 3 | 13. 先頭行より前にはさかのぼらない |

現在行も含むため、先行 2 行を指定すると最大 3 行が集計対象です。ID 0 に移動すると先行行がないので、現在行だけを使います。

[WINDOW JOIN](/ja/dbms-v2/query/joins/window/) と混同しやすいので、範囲を決める単位を比較しましょう。

| 機能 | 範囲の基準 |
|---|---|
| ROWS フレーム | 並べた**行数**。「前の 2 行」 |
| [WINDOW JOIN](/ja/dbms-v2/query/joins/window/) | **時間の長さ**。「直前 60 秒」 |

収集間隔が一定なら両者の結果は似ていますが、不規則な場合は大きく異なります。測定がまばらな区間では「前の 2 行」がはるか以前の時刻までさかのぼることがあります。

`PARTITION BY` が機器ごとに計算を分け、フレームはパーティションの境界で打ち切られます（例 9）。

フレームの境界は次のように組み合わせます。

| 指定 | 範囲 |
|---|---|
| `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` | 前 2 行と現在行の計 3 行で移動集計 |
| `ROWS 2 PRECEDING` | 上と同じ短縮形（例 5） |
| `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` | 先頭から現在まで累積 |
| `ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING` | 前後 1 行を含む中心移動集計 |
| `ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING` | 現在から末尾まで逆向きに累積 |

両端を含みます。幅は 0 以上の整数型の文定数または整数バインドです。NULL、負数、非整数、入力行に依存する幅は使えません。フレーム全体がパーティション外なら空になり、COUNT は 0、他の集計は空入力の規則に従います。

`ROWS` フレームでは、`OVER` 内の `ORDER BY` で各行を **一意に** 区別できる必要があります。同時刻の行がある場合は、ID などの補助キーを `OVER` 内に追加してください。末尾の `ORDER BY` は出力順を指定するだけなので、フレーム計算時の同順位は解消できません（例 7）。

[SAMPLE と FILL](/ja/dbms-v2/query/sample/fill/) の後に適用すると、補完した区間もフレームの 1 行を占めます。たとえば 3 区間の値が 10、NULL、20 なら、`AVG` は値がある 2 件の平均 15 を返します。空の区間を 0 で埋めると、10、0、20 の 3 件の平均は 10 になります。

記述順序と引数の制約は [OVER と ROWS の BNF 全文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) を参照してください。

### 使用するテーブルの確認 {#check-which-table-to-use}

| 確認する結果 | 入力 |
|---|---|
| 冒頭のグラフ | 共通の `TS13_SUB`、ID 0～7 の 8 行 |
| [移動合計](#example-1)と例 2～6 | 共通の `TS13_MOTOR`、ID 101～118 の 18 行 |
| [同順位のエラー](#example-7)、[機器別の集計](#example-9) | それぞれ共通の `TS13_TIES` と `TS13_FILL` |
| [センサーの 6 行](#frame-cost)、[移動平均との差](#window-deviation) | 各リンク先の専用の `01-setup.sql` を使用 |
| [フィルターを適用する位置](#filter-scope) | 該当する節で `measurements` を直接作成 |

モーターのテーブルの先頭の測定値は 0、16、64、100、144、256、324、484 の順です。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [現在行と前の 2 行の移動合計](#example-1) | 正常終了 |
| 2 | [先頭から現在行までの累積合計](#example-2) | 正常終了 |
| 3 | [前後 1 行ずつを含む移動平均](#example-3) | 正常終了 |
| 4 | [空のフレームで COUNT が 0 を返す](#example-4) | 正常終了 |
| 5 | [ROWS の省略形を使う](#example-5) | 正常終了 |
| 6 | [現在行から末尾まで合計する](#example-6) | 正常終了 |
| 7 | [ウィンドウ内の並べ替えが一意でない場合](#example-7) | エラーの確認 |
| 8 | [フレーム幅が負の場合](#example-8) | エラーの確認 |
| 9 | [機器ごとの境界でフレームを区切る](#example-9) | 正常終了 |

## 1. 現在行と前の 2 行の移動合計 {#example-1}

3 行の移動合計です。ID 103 は `0 + 16 + 64 = 80`、ID 104 は `16 + 64 + 100 = 180` です。最初の 2 行は前の行が足りないので、存在する行だけを加算します。ID 101 は自身の値 0 だけで、ID 102 は `0 + 16 = 16` です。フレームが短くても NULL にはならないため、区間の先頭付近の移動平均は標本数が少ないことに注意してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/rows/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/rows/01.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は **18 行** です。先頭 8 行を示します。

| ID | RESULT |
| --- | --- |
| 101 | 0 |
| 102 | 16 |
| 103 | 80 |
| 104 | 180 |
| 105 | 308 |
| 106 | 500 |
| 107 | 724 |
| 108 | 1064 |


## 2. 先頭から現在行までの累積合計 {#example-2}

UNBOUNDED PRECEDING はパーティションの先頭から現在までを足します。ID 105 で例 1 と違いが現れます。移動合計は `64 + 100 + 144 = 308` ですが、累積合計は `0 + 16 + 64 + 100 + 144 = 324` です。生産量の累計などに使います。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/rows/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/rows/02.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は **18 行** です。先頭 8 行を示します。

| ID | RESULT |
| --- | --- |
| 101 | 0 |
| 102 | 16 |
| 103 | 80 |
| 104 | 180 |
| 105 | 324 |
| 106 | 580 |
| 107 | 904 |
| 108 | 1388 |

### 全体件数と累積件数を比べる {#frame-cost}

[ウィンドウ集計の実習ファイル](/assets/dbms-v2/ja/9.0/time-series-sql/window-aggregate/samples.zip) · [02-count.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/02-count.sql) · [03-running-sum.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/03-running-sum.sql)

次の 2 つのクエリは[センサー 6 行の例](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#sensor-counts)を使用します。`01-setup.sql` で準備し、両方の実行後に `07-cleanup.sql` で後片付けします。

```sql
SELECT id, sensor,
       COUNT(*) OVER () AS total_rows,
       COUNT(*) OVER (PARTITION BY sensor) AS n_rows,
       COUNT(v) OVER (PARTITION BY sensor) AS n_values,
       COUNT(*) OVER (PARTITION BY sensor ORDER BY tick, id) AS running_count
FROM DOC_WIN4718
ORDER BY id;

SELECT id, sensor, v,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id) AS running_sum
FROM DOC_WIN4718
ORDER BY id;
```

両方の結果を `id` で対応させると次のようになります。

| id | sensor | v | total_rows | n_rows | n_values | running_count | running_sum |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | A | 5 | 6 | 4 | 3 | 1 | 5 |
| 2 | A | 7 | 6 | 4 | 3 | 2 | 12 |
| 3 | A | 3 | 6 | 4 | 3 | 3 | 15 |
| 4 | A | NULL | 6 | 4 | 3 | 4 | 15 |
| 5 | B | NULL | 6 | 2 | 1 | 1 | NULL |
| 6 | B | 9 | 6 | 2 | 1 | 2 | 9 |

`n_rows` はセンサーごとの総行数です。`running_count` は `tick, id` 順に現在行まで数えます。`COUNT(*)` は測定値が NULL の行も含むため、5 行目では件数は 1、合計は NULL です。

パーティション全体の COUNT はパーティションごとに 1 回計算します。先頭行から現在行までの数値の SUM では新しく範囲に入った値だけを加算します。`ROWS` は 1 行ずつ、`RANGE` はソートキーが同じ行をまとめて含めます。移動フレームでは出力行ごとに範囲を読み直します。

### 現在値と移動平均との差 {#window-deviation}

[SELECT の結果式でウィンドウ関数を使う](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#window-expressions) · [01-setup.sql](/assets/dbms-9.0/time-series-sql/window-expression/01-setup.sql) · [05-multiple.sql](/assets/dbms-9.0/time-series-sql/window-expression/05-multiple.sql) · [10-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-expression/10-cleanup.sql)

先ほどの 6 行の実習とは別に、専用の `01-setup.sql` で用意する `DOC_LAG_SENSOR` を使います。各行で現在の値と直前の値の平均を取り、現在の値からその平均を引きます。

```sql
SELECT name, time, value,
       value - AVG(value) OVER (
           PARTITION BY name ORDER BY time
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS deviation
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

最初のフレームには 100 しかないので差は 0 です。続く 2 行は `110 − 105 = 5` と `120 − 115 = 5` です。

### 集計範囲と表示範囲 {#filter-scope}

[05-filter.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/05-filter.sql)

100 番から表示する場合、99 番の値を累積和に含めるかを先に決めます。以下は独立した例です。`measurements` が未使用の実習 DB で実行します。`sample_id` は機器ごとに一意です。

```sql
CREATE LOG TABLE measurements (device_id VARCHAR(16), sample_id INTEGER, value INTEGER);
INSERT INTO measurements VALUES ('A', 99, 10);
INSERT INTO measurements VALUES ('A', 100, 5);
```

**選択した行だけを加算する**

同じ SELECT の `WHERE` で 99 番を除くと、100 番の累積和は **5** です。

```sql
SELECT device_id, sample_id,
       SUM(value) OVER (PARTITION BY device_id ORDER BY sample_id) AS running_sum
FROM measurements
WHERE sample_id >= 100
ORDER BY device_id, sample_id;
```

**過去の測定値を含めて表示する行を選ぶ**

インラインビューで 99 番の 10 と 100 番の 5 を加算します。外側の SELECT で 100 番だけを表示しても累積和は **15** です。

```sql
SELECT device_id, sample_id, running_sum
FROM (
    SELECT device_id, sample_id,
           SUM(value) OVER (PARTITION BY device_id ORDER BY sample_id) AS running_sum
    FROM measurements
) m
WHERE sample_id >= 100
ORDER BY device_id, sample_id;
```

| WHERE の位置 | device_id | sample_id | running_sum |
|---|---|---:|---:|
| 集計前 | A | 100 | 5 |
| 集計後 | A | 100 | 15 |

件数にも同じ原則が適用されます。今日の測定件数を求める場合は集計前に期間を絞ります。全期間の件数と一緒に今日の行だけを表示する場合は集計後に外側の SELECT で期間を絞ります。

```sql
DROP TABLE measurements;
```

## 3. 前後 1 行ずつを含む移動平均 {#example-3}

`1 PRECEDING AND 1 FOLLOWING` は**未来行も含む**中心移動平均です。ID 103 は `(16 + 64 + 100) / 3 = 60` です。先頭 ID 101 には前行がなく、2 行だけの `(0 + 16) / 2 = 8` になります。未来行を使うため、その時点でのリアルタイム計算には適しません。ノイズを抑えて傾向を見る事後分析に使ってください。

この移動平均には次の測定が必要なので、元データの末尾に行を追加すると、それまで最後だった行の再計算結果も変わることがあります。将来のデータを使わずに判断する場合は、現在行で範囲を終えてください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/rows/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/rows/03.json)

```sql
SELECT ID,AVG(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は **18 行** です。先頭 8 行を示します。

| ID | RESULT |
| --- | --- |
| 101 | 8 |
| 102 | 26.66666667 |
| 103 | 60 |
| 104 | 102.6666667 |
| 105 | 166.6666667 |
| 106 | 241.3333333 |
| 107 | 354.6666667 |
| 108 | 461.3333333 |


## 4. 空のフレームで COUNT が 0 を返す {#example-4}

`BETWEEN 2 FOLLOWING AND 2 FOLLOWING` は、現在行からちょうど 2 行先の 1 行だけを指します。表にある先頭 8 行にはすべて 2 行先の行があり COUNT は 1 です。省略された ID 117、118 には 2 行先がないので、フレームは空で COUNT は 0 です。[全結果の末尾 2 行](/assets/dbms-v2/ja/9.0/time-series-sql/rows/04.json)を確認してください。空のフレームでは COUNT は 0、AVG や SUM は NULL になるので、両方を確認すると空かどうかを判別できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/rows/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/rows/04.json)

```sql
SELECT ID,COUNT(*) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 2 FOLLOWING AND 2 FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は **18 行** です。先頭 8 行を示します。

| ID | RESULT |
| --- | --- |
| 101 | 1 |
| 102 | 1 |
| 103 | 1 |
| 104 | 1 |
| 105 | 1 |
| 106 | 1 |
| 107 | 1 |
| 108 | 1 |


## 5. ROWS の省略形を使う {#example-5}

`ROWS 2 PRECEDING` は `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` の短縮形です。結果は例 1 と同じです。上限を省略すると現在行までになります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/rows/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/rows/05.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS 2 PRECEDING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は **18 行** です。先頭 8 行を示します。

| ID | RESULT |
| --- | --- |
| 101 | 0 |
| 102 | 16 |
| 103 | 80 |
| 104 | 180 |
| 105 | 308 |
| 106 | 500 |
| 107 | 724 |
| 108 | 1064 |


## 6. 現在行から末尾まで合計する {#example-6}

`CURRENT ROW AND UNBOUNDED FOLLOWING` は逆向きの累積合計です。最初の ID 101 は全体の合計 15916、ID 103 は先頭の 0 と 16 を除いた 15900 になります。残りの作業量など、後ろ側を合計する場合に使えます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/rows/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/rows/06.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は **18 行** です。先頭 8 行を示します。

| ID | RESULT |
| --- | --- |
| 101 | 15916 |
| 102 | 15916 |
| 103 | 15900 |
| 104 | 15836 |
| 105 | 15736 |
| 106 | 15592 |
| 107 | 15336 |
| 108 | 15012 |


## 7. ウィンドウ内の並べ替えが一意でない場合 {#example-7}

TS13_TIES には同時刻の行があり、`ORDER BY TIME` だけでは順序が決まりません。どちらが前の 1 行か判断できずエラーになります。 `OVER(ORDER BY TIME, ID ...)` のように、補助キーを**OVER 内**に追加してください。最終 ORDER BY を変えても解決しません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/rows/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/rows/07.json)

```sql
SELECT ID,SUM(VALUE) OVER(ORDER BY TIME ROWS 1 PRECEDING) FROM TS13_TIES;
```

この SQL はエラーを確認する例です。次の診断が返ります。

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: ROWS found duplicate ORDER BY keys within a partition. Add a unique secondary key to ORDER BY inside OVER.]
```

`OVER` 内で `ORDER BY TIME, SEQ` のように補助キーを指定します。同時刻の行をまとめて累積する場合は `RANGE` を使います。 [同順位の解消方法](/ja/dbms-v2/troubleshooting/tie-conflict/#row-order)

<details>
<summary>以前の診断 · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[旧サーバーとの互換性](/ja/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>

## 8. フレーム幅が負の場合 {#example-8}

幅は 0 以上です。`-1 PRECEDING` は定義できず拒否されます。整数型の文定数または整数バインドで指定し、行ごとに変わる式は使わないでください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/rows/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/rows/08.json)

```sql
SELECT ID,SUM(VALUE) OVER(ORDER BY TIME,ID ROWS BETWEEN -1 PRECEDING AND CURRENT ROW) FROM TS13_MOTOR;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_ROWS_BOUND).
```


## 9. 機器ごとの境界でフレームを区切る {#example-9}

`PARTITION BY NAME` があれば、フレームは機器の境界で切れます。機器 B の先頭行には「前の 1 行」がないため、自分の値だけを集計し、直前に表示された機器 A の最終値は使いません。異なる機器の測定が 1 つの移動平均に混ざらないよう、`PARTITION BY` を必ず指定してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/rows/09.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/rows/09.json)

```sql
SELECT NAME,ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 1 PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_FILL ORDER BY NAME,TIME,ID;
```

結果は **5 行** です。

| NAME | ID | RESULT |
| --- | --- | --- |
| A | 201 | 20 |
| A | 202 | 44 |
| A | 203 | 54 |
| B | 204 | 10 |
| B | 205 | 26 |

## TEXT トピック別の移動合計と平均 {#topic-rows}

Machbase 9.0 Standard Edition の `PARTITION BY topic` はトピック全体が同じ行をまとめます。各トピックの直前の行と現在行で合計と平均を求めます。この例は単独で実行します。

```sql
CREATE LOG TABLE DOC_MQTT (seq INTEGER, topic TEXT, reading DOUBLE);
INSERT INTO DOC_MQTT VALUES (1, 'factory/line01/motor/temperature', 25);
INSERT INTO DOC_MQTT VALUES (2, 'factory/line02/motor/temperature', 80);
INSERT INTO DOC_MQTT VALUES (3, 'factory/line01/motor/temperature', 27);
INSERT INTO DOC_MQTT VALUES (4, 'factory/line02/motor/temperature', 85);

SELECT seq, topic, reading,
       SUM(reading) OVER (
           PARTITION BY topic ORDER BY seq
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_sum,
       AVG(reading) OVER (
           PARTITION BY topic ORDER BY seq
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_avg
FROM DOC_MQTT
ORDER BY seq;
```

| seq | topic | reading | moving_sum | moving_avg |
|---:|---|---:|---:|---:|
| 1 | factory/line01/motor/temperature | 25 | 25 | 25 |
| 2 | factory/line02/motor/temperature | 80 | 80 | 80 |
| 3 | factory/line01/motor/temperature | 27 | 52 | 26 |
| 4 | factory/line02/motor/temperature | 85 | 165 | 82.5 |

3 行目は同じラインの 25 と 27 を使うため平均は 26 です。各トピックの最初のフレームは現在行だけです。

```sql
DROP TABLE DOC_MQTT;
```

[06-rows.sql](/assets/dbms-9.0/time-series-sql/text-partition/06-rows.sql) · [TEXT でパーティションを分ける](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#text-partition)

## 欠損値の順序 {#order-missing-values}

{{< dbms_since "v9.0.0" >}}

ウィンドウの整列キーに NULLS LAST を指定し欠損値を最後に処理します。同値は一意な補助キーで区別します。

[順位の例](/ja/dbms-v2/sql/syntax/window-function-over-syntax/)
