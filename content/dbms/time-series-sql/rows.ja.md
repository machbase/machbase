---
type: docs
title: '14.6 ROWSウィンドウフレーム'
weight: 60
toc: true
aliases:
  - /dbms-9.0/time-series-sql/rows/
---

{{< dbms_since "v9.0.0" >}}

移動平均や累積合計を計算します。現在行から前後の何**行**を一緒に集計するかを指定します。

| 機能 | 範囲の基準 |
|---|---|
| ROWSフレーム | 並べた**行数**。「前の2行」 |
| [WINDOW JOIN](../joins/window/) | **時間の長さ**。「直前60秒」 |

収集間隔が一定なら似た結果でも、不規則なら大きく変わります。
観測の少ない区間の「前の2行」は、かなり古い時刻まで遡ることがあります。
PARTITION BYは装置ごとの計算を分け、フレームはパーティション境界で切られます（例9）。

| 指定 | 範囲 |
|---|---|
| `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` | 前2行と現在行の計3行で移動集計 |
| `ROWS 2 PRECEDING` | 上と同じ短縮形（例5） |
| `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` | 先頭から現在まで累積 |
| `ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING` | 前後1行を含む中心移動集計 |
| `ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING` | 現在から末尾まで逆向きに累積 |

両端を含みます。幅は0以上の整数型の文定数または整数バインドです。
NULL、負数、非整数、入力行に依存する幅は使えません。
フレーム全体がパーティション外なら空になり、COUNTは0、他の集計は空入力の規則に従います。

ROWS フレームでは OVER 内の ORDER BY は行を**一意に**並べる必要があります。
同時刻の行があればIDなどの補助キーもOVER内に指定してください。
最終ORDER BYは表示順しか変えず、フレーム計算の同順位を解決しません（例7）。

SAMPLEの結果に適用すると、FILLが作ったバケットも1行と数えます。
実測のないバケットが移動平均の計算に入ることがあるため、
[FILL](../sample/fill/)と併用する場合は意図した計算か確認してください。

句の順序と引数の制約は、[OVERとROWSのBNF](../../reference/sql/syntax/window-function-over-syntax/#rows-bnf)を参照してください。
TS13_MOTORはID 101〜118の18行で、VALUEは0、16、64、100、144、256、324、484…です。

[共通の準備と後片付け](../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [前2行と現在行の移動合計](#example-1) | 正常系 |
| 2 | [先頭から現在までの累積合計](#example-2) | 正常系 |
| 3 | [前後1行の移動平均](#example-3) | 正常系 |
| 4 | [空のフレームでCOUNTは0になる](#example-4) | 正常系 |
| 5 | [ROWSの短縮形を使う](#example-5) | 正常系 |
| 6 | [現在行から末尾まで合計する](#example-6) | 正常系 |
| 7 | [ウィンドウ内の曖昧な順序は使えない](#example-7) | エラー確認 |
| 8 | [フレーム幅に負数は使えない](#example-8) | エラー確認 |
| 9 | [装置ごとのフレームは境界を越えない](#example-9) | 正常系 |

## 1. 前2行と現在行の移動合計 {#example-1}

3行の移動合計です。ID 103は `0 + 16 + 64 = 80`、ID 104は `16 + 64 + 100 = 180` です。
最初の2行は前の行が不足し、存在する行だけを足します。
ID 101は自身の0、ID 102は `0 + 16 = 16` です。
行不足でもNULLにはなりません。区間先頭の移動平均は標本が少ない点に注意してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/rows/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/rows/01.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は**18行**です。先頭8行を示します。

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

## 2. 先頭から現在までの累積合計 {#example-2}

UNBOUNDED PRECEDINGはパーティションの先頭から現在までを足します。
ID 105で例1と違いが現れます。移動合計は `64 + 100 + 144 = 308` ですが、
累積合計は `0 + 16 + 64 + 100 + 144 = 324` です。
生産量の累計などに使います。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/rows/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/rows/02.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は**18行**です。先頭8行を示します。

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

[ウィンドウ集計の実習ファイル](/assets/dbms-9.0/time-series-sql/window-aggregate/samples.zip) ·
[02-count.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/02-count.sql) ·
[03-running-sum.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/03-running-sum.sql)

次の2文は[センサーの6行](../../reference/sql/syntax/window-function-over-syntax/#sensor-counts)を使います。最初に
`01-setup.sql`、両方の照会後に `07-cleanup.sql` を実行します。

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

`n_rows` はセンサーごとの総行数です。`running_count` は `tick, id` 順に現在行まで数えます。`COUNT(*)` は測定値が NULL
の行も含むため、5行目では件数は 1、合計は NULL です。

パーティション全体の COUNT はパーティションごとに一度計算します。先頭から現在行までの数値型 SUM は新たに入った値だけを加算します。`ROWS` は1行ずつ、`RANGE`
は同じ整列キーの行をまとめて含めます。移動フレームは出力行ごとに再走査します。

### 現在値と移動平均との差 {#window-deviation}

[SELECT の結果式でウィンドウ関数を使う](../../reference/sql/syntax/window-function-over-syntax/#window-expressions)
· [01-setup.sql](/assets/dbms-9.0/time-series-sql/window-expression/01-setup.sql) ·
[05-multiple.sql](/assets/dbms-9.0/time-series-sql/window-expression/05-multiple.sql) ·
[10-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-expression/10-cleanup.sql)

ここでは別の実習の `01-setup.sql` で作成する `DOC_LAG_SENSOR` を使います。現在値から現在行と直前行の平均を引きます。

```sql
SELECT name, time, value,
       value - AVG(value) OVER (
           PARTITION BY name ORDER BY time
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS deviation
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

最初のフレームには 100 しかないため差は 0 です。続く2行の差は `110 − 105 = 5` と `120 − 115 = 5` です。

### 集計範囲と表示範囲 {#filter-scope}

[05-filter.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/05-filter.sql)

100 番から表示する場合、99 番の値を累積和に含めるかを先に決めます。以下は独立した例です。`measurements` が未使用の実習 DB で実行します。`sample_id`
は装置ごとに一意です。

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

## 3. 前後1行の移動平均 {#example-3}

`1 PRECEDING AND 1 FOLLOWING` は**未来行も含む**中心移動平均です。
ID 103は `(16 + 64 + 100) / 3 = 60` です。
先頭ID 101には前行がなく、2行だけの `(0 + 16) / 2 = 8` になります。
未来行を使うため、その時点でのリアルタイム計算には適しません。
ノイズを抑えて傾向を見る事後分析に使ってください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/rows/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/rows/03.json)

```sql
SELECT ID,AVG(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は**18行**です。先頭8行を示します。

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

## 4. 空のフレームでCOUNTは0になる {#example-4}

`BETWEEN 2 FOLLOWING AND 2 FOLLOWING` は、現在のちょうど2行後だけを指します。
表示する先頭8行では2行後が存在し、COUNTは1です。
末尾2行では該当行がなく、フレームは空でCOUNTは0です。
空フレームのAVGやSUMはNULLになるため、COUNTと併せると空であることを確認できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/rows/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/rows/04.json)

```sql
SELECT ID,COUNT(*) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 2 FOLLOWING AND 2 FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は**18行**です。先頭8行を示します。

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

## 5. ROWSの短縮形を使う {#example-5}

`ROWS 2 PRECEDING` は `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` の短縮形です。
結果は例1と同じです。上限を省略すると現在行までになります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/rows/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/rows/05.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS 2 PRECEDING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は**18行**です。先頭8行を示します。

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

`CURRENT ROW AND UNBOUNDED FOLLOWING` は逆向きの累積合計です。
最初のID 101は全体の合計15916、ID 103は先頭の0と16を除いた15900になります。
残りの作業量など、後ろ側を合計する場合に使えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/rows/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/rows/06.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

結果は**18行**です。先頭8行を示します。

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

## 7. ウィンドウ内の曖昧な順序は使えない {#example-7}

TS13_TIESには同時刻の行があり、`ORDER BY TIME` だけでは順序が決まりません。
どちらが前の1行か判断できずエラーになります。
`OVER(ORDER BY TIME, ID ...)` のように、補助キーを**OVER内**に追加してください。
最終ORDER BYを変えても解決しません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/rows/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/rows/07.json)

```sql
SELECT ID,SUM(VALUE) OVER(ORDER BY TIME ROWS 1 PRECEDING) FROM TS13_TIES;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: ROWS found duplicate ORDER BY keys within a partition. Add a unique secondary key to ORDER BY inside OVER.]
```

`OVER` 内で `ORDER BY TIME, SEQ` のように補助キーを指定します。同時刻の行をまとめて累積する場合は `RANGE` を使います。
[同順位の解消方法](../../troubleshooting/tie-conflict/#row-order)

<details>
<summary>旧診断 · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[旧サーバーとの互換性](../../troubleshooting/tie-conflict/#compatibility)

</details>

## 8. フレーム幅に負数は使えない {#example-8}

幅は0以上です。`-1 PRECEDING` は定義できず拒否されます。
整数型の文定数または整数バインドで指定し、行ごとに変わる式は使わないでください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/rows/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/rows/08.json)

```sql
SELECT ID,SUM(VALUE) OVER(ORDER BY TIME,ID ROWS BETWEEN -1 PRECEDING AND CURRENT ROW) FROM TS13_MOTOR;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_ROWS_BOUND).
```

## 9. 装置ごとのフレームは境界を越えない {#example-9}

`PARTITION BY NAME` により、フレームは装置境界で切られます。
装置Bの先頭には前の1行がなく、自身の値だけを集計します。
直前に表示された装置Aの末尾値を使うことはありません。
PARTITION BYを省くと別装置の値が1つの移動平均に混ざるため、装置別計算では必ず指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/rows/09.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/rows/09.json)

```sql
SELECT NAME,ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 1 PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_FILL ORDER BY NAME,TIME,ID;
```

結果は**5行**です。

| NAME | ID | RESULT |
| --- | --- | --- |
| A | 201 | 20 |
| A | 202 | 44 |
| A | 203 | 54 |
| B | 204 | 10 |
| B | 205 | 26 |

## TEXT トピック別の移動合計と平均 {#topic-rows}

Machbase 9.0 Standard Edition の `PARTITION BY topic`
はトピック全体が同じ行をまとめます。各トピックの直前の行と現在行で合計と平均を求めます。この例は単独で実行します。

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

3行目は同じラインの 25 と 27 を使うため平均は 26 です。各トピックの最初のフレームは現在行だけです。

```sql
DROP TABLE DOC_MQTT;
```

[06-rows.sql](/assets/dbms-9.0/time-series-sql/text-partition/06-rows.sql) ·
[TEXT でパーティションを分ける](../../reference/sql/syntax/window-function-over-syntax/#text-partition)

## 欠損値の順序

{{< dbms_since "v9.0.0" >}}

ウィンドウの整列キーに NULLS LAST を指定し欠損値を最後に処理します。同値は一意な補助キーで区別します。

[順位の例](../../reference/sql/syntax/window-function-over-syntax/)
