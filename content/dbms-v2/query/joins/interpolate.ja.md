---
type: dbms-v2
title: INTERPOLATE JOIN · 前後の実測値による補間
weight: 40
toc: true
original: /ja/dbms/time-series-sql/joins/interpolate/
description: 測定のない時刻の値を前後の 2 点から推定します。許容する間隔を指定して、センサーの長い停止期間を除外します。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "モーターの実測値とイベントの照合 · INTERPOLATE" "interpolate" >}}

グラフで 21 秒を選び、`MAX GAP` を 3 秒から 4 秒に変えてください。イベント時刻に測定がなければ、同じ機器の直前と直後の実測値を直線で結んで値を推定します。

| 段階 | このアラームでの計算 |
|---|---|
| 前後の測定を探す | 18 秒の 324 と 22 秒の 484 |
| 測定間隔と上限を比較する | `22 − 18 = 4 秒`。上限が 3 秒ならここで NULL を返して終了 |
| 区間内のアラームの位置を求める | `(21 − 18) ÷ (22 − 18) = 3/4` |
| 上限が 4 秒以上なら補間する | `324 + (484 − 324) × 3/4 = 444` |

実習用の信号は経過秒数を二乗して作成しています。補間では 2 点を **直線** で結ぶので、21 の二乗の 441 とは異なる 444 になります。温度や圧力など連続的に変化する値でも、補間値と同時刻の実測値は[出所情報](/ja/dbms-v2/query/provenance/#example-5)で区別してください。開閉のように中間の状態がない場合は ASOF や LT で直前の実測値を取得します。

`MAX GAP` は、**左右の実測時刻の間隔全体**に対する上限です。基準時刻から各実測時刻までの許容半径ではありません。21 秒から左右が 3 秒と 1 秒離れていても、判定する間隔は 4 秒です。上限と等しい間隔は許可されます（例 2）。

同じ時刻の実測値があれば、その値を使い、もう一方の実測値は必要ありません。完全一致がなく、片側の実測値がない場合や間隔が上限を超える場合は NULL になります。端の値を延長する外挿は行いません。

```text
09:59:59        10:00:00        10:00:01
   ●───────────────┼───────────────●
  V=10            V=?            V=14
   └────────────── 2 s ────────────┘
```

基準時刻 10:00:00 は 2 つの測定の中間です。`MAX GAP 2s` なら `10 + (14 - 10) × 1/2 = 12` です。`MAX GAP 1s` では、両方とも基準時刻から 1 秒の距離にあっても、測定間隔が 2 秒なので NULL になります。

[TAG 実習](#tag-interpolation) · [実行計画](#endpoint-range) · [時間範囲の制限](#prefilter)

[工場と機器を組み合わせて識別する](#factory-device) · [派生入力の整数キー](#derived-integer-key)

完全一致があればその時刻の同順位を解消します。一致しなければ両端を個別に確認します。`ERR-02391` の `left endpoint` は基準時刻以前、`right endpoint` はそれより後の観測です。`MAX GAP` は間隔を制限し、`TIE` は各端点の候補を選びます。 [同順位の解消方法](/ja/dbms-v2/troubleshooting/tie-conflict/#resolve)

## 型と入力範囲 {#types-and-input-scope}

| 前後の実測値 | 補間結果 |
|---|---|
| 整数、FLOAT、DOUBLE | DOUBLE |
| DECIMAL | 整数部の桁数を保ち、小数部の桁数を拡張 |
| 実際の長さが等しい数値配列 | 同じ位置の要素ごとに計算した DOUBLE 配列 |
| いずれかの端点で必要な値が NULL | 該当する値は NULL |
| 文字列 | 補間不可 |

右入力から直接参照できる出力は、`COLUMNS` に指定した列に限られます（例 8）。補間しない列を暗黙に取得することはありません。右入力を時刻で絞る場合は[基準区間の前後の観測](#prefilter)を残します。

句の順序と引数の制約は、[時系列 JOIN、TIMESTAMP、TIE の BNF](/ja/dbms-v2/sql/syntax/time-series-join-syntax/)を参照してください。

### 実習を選ぶ {#choose-an-exercise}

| 確認内容 | 準備 |
|---|---|
| [補間値と MAX GAP](#example-1) | [共通の setup.sql](/ja/dbms-v2/query/#exercise-setup) を 1 回実行して例 1～8 を試す |
| [工場ごとの機器番号](#factory-device) | 別途 REQUESTS4720 と OBSERVATIONS4720 を用意 |
| [計算で求めた整数キー](#derived-integer-key) | サーバーが読める CSV と専用の KEYS4720 を使用 |
| [TAG の時刻の境界と同順位](#tag-interpolation) | DOC_GAP 系テーブルの専用準備ファイルを使用 |

ARRAY の両端点は、実際の要素数が等しくなければなりません。宣言上限が同じでも実際の長さが異なると補間エラーになります。長さが等しい配列は要素ごとに補間し、NULL 要素の位置を維持します。

### 異なる整数型のキーで補間する {#integer-keys}

Machbase 9.0 Standard Edition の `INTERPOLATE JOIN` は、型が異なる整数キーを直接比較できます。例えば要求側の `INTEGER` と観測側の `LONG` を `ON L.DEVICE_ID = R.DEVICE_ID` で結合します。

メモリー上で補間候補を探すときは、以下の 6 種類の列を等号で直接結ぶと、キーで候補を絞り込めます。この表が対象とするのは `ON` のキーです。`COLUMNS` で補間する測定値の型は別に指定します。

| バイト数 | 符号付き | 符号なし |
|---:|---|---|
| 2 | `SHORT` | `USHORT` |
| 4 | `INTEGER` | `UINTEGER` |
| 8 | `LONG` | `ULONG` |

`INTEGER` の 7 と `UINTEGER` の 7 は一致します。負数は符号なし整数と一致しません。同じビット列でも数値の違いを区別します。キーが NULL の場合、両側が NULL でも一致しません。

`CAST(R.DEVICE_ID AS INTEGER)` で幅を狭めると大きな ID を保持できないことがあります。[整数の値域](/ja/dbms-v2/sql/types/#integer-join-key)を保ってください。[TAG 時間インデックス探索](#endpoint-range)には別の条件があります。

### 工場と機器を組み合わせて識別する {#factory-device}

[整数キー補間の実習ファイル](/assets/dbms-v2/ja/9.0/time-series-sql/interpolate-key/samples.zip) · [01-setup.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/01-setup.sql) · [02-mixed-key.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/02-mixed-key.sql) · [04-cleanup.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/04-cleanup.sql)

工場 1 と工場 2 はどちらも機器番号 7 を使います。機器番号だけでは他の工場の値が混ざるので工場番号も比較します。例 1〜8 および TAG 実習とは独立した例です。テーブル名が未使用の実習 DB で実行してください。

| キー | REQUESTS4720 | OBSERVATIONS4720 |
|---|---|---|
| `FACTORY_ID` | SHORT | LONG |
| `DEVICE_ID` | INTEGER | UINTEGER |

`FROM_TIMESTAMP` の引数はナノ秒です。例えば 10,000,000 は 10 ms です。

```sql
CREATE LOG TABLE REQUESTS4720 (
    ID INTEGER, FACTORY_ID SHORT, DEVICE_ID INTEGER, TM DATETIME
);
CREATE LOG TABLE OBSERVATIONS4720 (
    FACTORY_ID LONG, DEVICE_ID UINTEGER, TM DATETIME, SEQ INTEGER, V DOUBLE
);

INSERT INTO REQUESTS4720 VALUES (1, 1, 7, FROM_TIMESTAMP(10000000));
INSERT INTO REQUESTS4720 VALUES (2, 1, 7, FROM_TIMESTAMP(20000000));
INSERT INTO REQUESTS4720 VALUES (3, 3, 7, FROM_TIMESTAMP(10000000));
INSERT INTO OBSERVATIONS4720 VALUES (1, 7, FROM_TIMESTAMP(0), 1, 10);
INSERT INTO OBSERVATIONS4720 VALUES (1, 7, FROM_TIMESTAMP(20000000), 2, 26);
INSERT INTO OBSERVATIONS4720 VALUES (1, 7, FROM_TIMESTAMP(20000000), 3, 30);
INSERT INTO OBSERVATIONS4720 VALUES (2, 7, FROM_TIMESTAMP(10000000), 4, 99);
EXEC TABLE_FLUSH(REQUESTS4720);
EXEC TABLE_FLUSH(OBSERVATIONS4720);
```

工場 1 の機器 7 には 20 ms 時点の測定値が 2 件あります。`TIE LAST BY R.SEQ` は連番が最大の 3 番の値 30 を選びます。

```text
FACTORY_ID  DEVICE_ID     0 ms       10 ms       20 ms
     1          7          10 ─────────?────────── 30 (SEQ 3)
     2          7                      99
```

```sql
SELECT L.ID, R.V
FROM REQUESTS4720 L TIMESTAMP(TM)
INTERPOLATE JOIN OBSERVATIONS4720 R TIMESTAMP(TM)
ON L.FACTORY_ID = R.FACTORY_ID AND L.DEVICE_ID = R.DEVICE_ID
COLUMNS(R.V) MAX GAP 20ms TIE LAST BY R.SEQ
ORDER BY L.ID;
```

| ID | V | 選択基準 |
|---:|---:|---|
| 1 | 20 | 工場 1 の実測値の間を補間します。10 ms の 99 は工場 2 の値です。 |
| 2 | 30 | 20 ms に完全一致するため SEQ 3 の値を使います。 |
| 3 | NULL | 工場 3 の観測がないため要求行を残します。 |

最初のリクエストでは両端の間隔が `MAX GAP 20ms` と等しいため許容されます。10 ms 時点の値は `10 + (30 - 10) × 10 / 20 = 20` です。実習が終わったら、この例で作成した 2 つのテーブルを削除します。

```sql
DROP TABLE REQUESTS4720;
DROP TABLE OBSERVATIONS4720;
```

### 派生入力で区間キーを作る {#derived-integer-key}

[03-derived-key.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/03-derived-key.sql) · [期待結果](/assets/dbms-9.0/time-series-sql/interpolate-key/expected.json)

派生テーブルで計算した整数列を `ON L.K = R.K` で直接比較できます。整数列同士の等価条件だけを `AND` で結ぶ場合、複数のキーをまとめて候補を絞り込めます。

`03-derived-key.sql` は独立した実習です。DB サーバーの空のディレクトリ `/srv/dfq/interpolate-key` に ZIP を展開し、`keys.csv` と[サーバー上のパスの読み取り権限](/ja/dbms-v2/files/read/operations/#load-access)を確認します。`KEYS4720` がない実習用 DB で開始してください。スクリプトはデータの投入、以下のクエリ、テーブルの削除まで行います。

```sql
SELECT L.SEQ, R.V
FROM (
    SELECT SEQ, TS, CAST(FLOOR(SEQ/30.0) AS INTEGER) AS K
    FROM KEYS4720
) L TIMESTAMP(TS)
INTERPOLATE JOIN (
    SELECT TS, V, SEQ, CAST(FLOOR(SEQ/30.0) AS LONG) AS K
    FROM KEYS4720
) R TIMESTAMP(TS)
ON L.K = R.K
COLUMNS(R.V) MAX GAP 30s TIE LAST BY R.SEQ
ORDER BY L.SEQ;
```

このファイルでは `SEQ` が 1 秒ごとに 1 ずつ増えるため、`FLOOR(SEQ/30.0)` が 30 秒区間を示します。たとえば 29 番のキーは 0、30 番は 1 です。測定間隔が一定でなければ、連番だけで時間区間は決められません。

左右が同じテーブルを読むため全 3,601 行が時刻に完全一致し、`V = SEQ` です。[キー分布と性能](/ja/dbms-v2/operations/tuning/performance-query-tuning/#interpolate-key-cost) · [UTC とクロックエラー](/ja/dbms-v2/query/provenance/#interpolate-clock)

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [前後のモーターの実測値から補間する](#example-1) | 正常終了 |
| 2 | [MAX GAP と等しい間隔を許可する](#example-2) | 正常終了 |
| 3 | [上限を超える間隔では NULL を返す](#example-3) | 正常終了 |
| 4 | [同時刻の測定があればもう一方の端点は不要](#example-4) | 正常終了 |
| 5 | [配列の要素と DECIMAL 値を補間する](#example-5) | 正常終了 |
| 6 | [右側の入力が空でも左側のイベントを残す](#example-6) | 正常終了 |
| 7 | [MAX GAP に 0 を指定した場合のエラー](#example-7) | エラーの確認 |
| 8 | [COLUMNS にない右側の列を取得した場合のエラー](#example-8) | エラーの確認 |

## 1. 前後のモーターの実測値から補間する {#example-1}

10 秒と 30 秒のイベントは同時刻の実測値 100 と 900 をそのまま使います。21 秒では 18 秒（324）と 22 秒（484）から 444、41 秒では 38 秒（1444）と 42 秒（1764）から 1684、46 秒では 44 秒（1936）と 48 秒（2304）から 2120 を求めます。60 秒では後の測定がないため NULL です。間隔の上限を 120 秒に広げても、最後の 50 秒の実測値をその先まで延長することはありません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/interpolate/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 120s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | EVENT_S | INTERPOLATED_VALUE |
| --- | --- | --- |
| 1 | 10 | 100 |
| 2 | 21 | 444 |
| 3 | 30 | 900 |
| 4 | 41 | 1684 |
| 5 | 46 | 2120 |
| 6 | 60 | NULL |


## 2. MAX GAP と等しい間隔を許可する {#example-2}

補間に使う 3 組は 18～22 秒、38～42 秒、44～48 秒で、いずれも間隔がちょうど 4 秒です。`MAX GAP 4s` は境界を含むため、例 1 と同じ結果になります。上限と等しい場合の動作をこの例で確認できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/interpolate/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | 444 |
| 3 | 900 |
| 4 | 1684 |
| 5 | 2120 |
| 6 | NULL |


## 3. 上限を超える間隔では NULL を返す {#example-3}

`MAX GAP 3s` に狭めると、間隔が 4 秒の 3 組はすべて上限を超え、21、41、46 秒は NULL になります。一方、10 秒と 30 秒には同時刻の測定があり、もう一方の測定を必要としないため実測値が残ります。測定の少ない区間で無理に補間しないよう、`MAX GAP` を実際の収集周期に合わせて指定してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/interpolate/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 3s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | NULL |
| 3 | 900 |
| 4 | NULL |
| 5 | NULL |
| 6 | NULL |


## 4. 同時刻の測定があればもう一方の端点は不要 {#example-4}

`MAX GAP` を 1 ナノ秒まで縮めても 10 秒のイベントは 100 を返します。同時刻の実測があれば補間は不要で、もう一方の実測を探さないためです。 `MAX GAP` は補間が必要な場合に適用されます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/interpolate/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 1ns WHERE e.ID=1;
```

結果は **1 行** です。

| ID | VALUE |
| --- | --- |
| 1 | 100 |


## 5. 配列の要素と DECIMAL 値を補間する {#example-5}

数値スカラーだけでなく、数値 ARRAY と DECIMAL も補間できます。ID 1 は 0 秒と 2 秒の中間なので、V は 20 と 24 の間の 22、ARRAY は `[0,10]` と `[2,12]` を要素ごとに補間した `[1.0, 11.0]`、DECIMAL は 20.50 と 24.50 の間の 22.5 になります。ID 2 は 2 秒と 5 秒の間の 3 秒地点で、V は 26 です。

ID 3 は最後の実測である 5 秒より後の 9 秒なので右端点がなく、ID 4 は K が 2 で対応する右入力がないため、どちらも NULL になります。整数と ARRAY は DOUBLE 系に昇格し、DECIMAL は整数桁を維持して精度を拡張します。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/interpolate/05.json)

```sql
SELECT l.ID,r.V,r.AR,r.D FROM TS13_REF l TIMESTAMP(TIME) WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_RAW r TIMESTAMP(TIME) WITH SOURCE(ID(ID)) ON l.K=r.K COLUMNS(r.V,r.AR,r.D) MAX GAP 4s ORDER BY l.ID;
```

結果は **4 行** です。

| ID | V | AR | D |
| --- | --- | --- | --- |
| 1 | 22 | [1.0, 11.0] | 22.500000000000000 |
| 2 | 26 | [3.0, 13.0] | 26.500000000000000 |
| 3 | NULL | NULL | NULL |
| 4 | NULL | NULL | NULL |


## 6. 右側の入力が空でも左側のイベントを残す {#example-6}

右側の入力に `ID<0` を適用して 1 行も残らないようにしました。それでも左側のイベントは残り、値だけが NULL になります。補間の根拠がない場合に 0 や直前の値で自動的に埋めることはありません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/interpolate/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN (SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE ID<0) m TIMESTAMP(TIME) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2;
```

結果は **1 行** です。

| ID | VALUE |
| --- | --- |
| 2 | NULL |


## 7. MAX GAP に 0 を指定した場合のエラー {#example-7}

`MAX GAP` は 0 より大きい値が必要です。0 では補間を許可する区間がなく、指定は拒否されます。 `5m` のような正の固定期間、または括弧内に正の整数ナノ秒式を指定してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/interpolate/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 0s;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2379 - INTERPOLATE JOIN MAX GAP requires a positive fixed duration, such as 5m, or a positive integer nanosecond expression in parentheses.
```


## 8. COLUMNS にない右側の列を取得した場合のエラー {#example-8}

`COLUMNS(m.VALUE)` に VALUE だけを指定しながら、SELECT で `m.ID` も取得しようとするとエラーになります。補間値は 2 つの測定から計算するので、元の行を表す ID を 1 つに決められません。状態コードのように補間できない列が必要なら、[ASOF](/ja/dbms-v2/query/joins/asof/) や [LT](/ja/dbms-v2/query/joins/lt/) で別途取得してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/interpolate/08.json)

```sql
SELECT e.ID,m.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2378 - Column (m.ID) is unavailable after INTERPOLATE JOIN. Use an output column from COLUMNS or a supported join key.
```

## TAG テーブルで特定のセンサーの値を補間する {#tag-interpolation}

[TAG 補間の実習ファイル](/assets/dbms-v2/ja/9.0/time-series-sql/tag-interpolate/samples.zip) · [01-setup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/01-setup.sql) · [02-basic.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/02-basic.sql)

Machbase 9.0 Standard Edition で 2 つの時刻のセンサー A の値を求めます。例 1～8 とは独立した実習です。新しい実習用 DB で `01-setup.sql` または以下の準備 SQL を 1 回だけ実行してください。同名のテーブルがあれば別の名前を使ってください。

```sql
CREATE LOG TABLE DOC_GAP_CLOCK (ts DATETIME);
CREATE TAG TABLE DOC_GAP_SENSOR (
    name VARCHAR(32) PRIMARY KEY,
    ts DATETIME BASETIME,
    v DOUBLE SUMMARIZED,
    seq LONG
) TAG_DUPLICATE_CHECK_DURATION=0;

INSERT INTO DOC_GAP_CLOCK VALUES ('2026-12-16 10:00:00');
INSERT INTO DOC_GAP_CLOCK VALUES ('2026-12-16 10:05:00');
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 09:59:59', 10, 1);
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 10:00:01', 14, 2);
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 10:04:59', 20, 3);
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 10:05:01', 26, 4);
EXEC TABLE_FLUSH(DOC_GAP_SENSOR);
```

`DOC_GAP_CLOCK` には基準時刻しかありません。`'A' AS ka` で各行にセンサー名を付け、`ON c.ka = s.name` でタグ A の観測を選びます。

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
ORDER BY c.ts;
```

`TIMESTAMP(ts)` で各入力の時間軸を指定し、`COLUMNS(s.v)` で補間する値を選びます。同じ時刻に複数の観測がある場合は `TIE LAST BY s.seq` で最大の連番を選びます。

| 基準時刻 | 前後の実測値 | MAX GAP 2s | MAX GAP 1s |
|---|---|---:|---:|
| 10:00:00 | 10, 14 | 12 | NULL |
| 10:05:00 | 20, 26 | 23 | NULL |

`02-basic.sql` は 2 つの条件を順に実行します。間隔を 1 秒に縮めても基準となる 2 行はどちらも残ります。

### 時間インデックスの探索を確認する {#endpoint-range}

右側の TAG 名と同じ型のキーを等価条件で結び、時間インデックスに上限と下限を適用できると、基準時刻の前後を探索できます。左入力で直接投影した文字列定数も対象です。関数や計算式でキーを作る場合は実行計画を確認してください。

1. 基準時刻に一致する実測値があれば、その値を使います。
2. 一致しない場合、まず過去と未来をそれぞれ MAX GAP の範囲で探索します。
3. 前後の観測間の実際の間隔で補間の可否を判断します。

片側に候補がない場合、最も近い観測の重複と出典を確認するため、その方向に探索範囲を広げることがあります。読み取る行数は観測密度や重複によって変わります。

[03-explain.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/03-explain.sql)

上の SELECT に `EXPLAIN FULL` を付け、`TIME JOIN INDEX ENDPOINT RANGE` または `TIME JOIN INDEX ENDPOINT RANGE REPLAY` を確認します。例の `MAX GAP 2s` の実行結果から抜粋しています。

```text
PROBES=6 RHS_ROWS=4
```

2 つの基準時刻について、同時刻、過去、未来をそれぞれ探すため、探索は計 6 回です。右側の入力から実測 4 行を読みました。[大規模な TAG クエリの実行計画](/ja/dbms-v2/operations/tuning/performance-query-tuning/#tag-interpolate-plan)も確認してください。

### 右入力の時間範囲を制限する {#prefilter}

まず追加の時間条件なしで実行計画を確認します。手動で絞る場合は、最初の基準時刻から MAX GAP を引いた時刻から最後の基準時刻に MAX GAP を足した時刻まで、両端を含めます。

| 基準時刻 | 残す観測 | `MAX GAP 2s` の境界 |
|---|---|---|
| 10:00:00 | 09:59:59 | 09:59:58 |
| 10:05:00 | 10:05:01 | 10:05:02 |

この例では右側 TAG の基準時間列に直接指定した次の `BETWEEN` が補間候補を制限します。前後の観測を残すため 12 と 23 が得られます。

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
WHERE s.ts BETWEEN '2026-12-16 09:59:58' AND '2026-12-16 10:05:02'
ORDER BY c.ts;
```

同じ範囲を右入力のサブクエリで先に指定することもできます。

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN (
    SELECT name, ts, v, seq FROM DOC_GAP_SENSOR
    WHERE ts BETWEEN '2026-12-16 09:59:58' AND '2026-12-16 10:05:02'
) s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
ORDER BY c.ts;
```

この範囲では 12 と 23 が保たれます。10:00:00 から 10:05:00 だけにすると最初の行の過去観測と最後の行の未来観測が失われ、両方が NULL になります。

手動フィルターは候補を除外します。遠い時刻の重複による `TIE` エラーや[出典情報](/ja/dbms-v2/query/provenance/#gap-sources)も確認する場合は、その観測も残してください。

| この実習の条件 | 実行計画 | 10:00:00 | 10:05:00 |
|---|---|---:|---:|
| 自動探索 | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| `WHERE s.ts BETWEEN …` | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| 右入力のサブクエリ | `TIME JOIN` | 12 | 23 |

両条件とも 09:59:58 から 10:05:02 までを含みます。他の右側の列や他の JOIN には同じ動作を想定しないでください。補間結果を絞り込むには、補間をサブクエリにして外側の SELECT で条件を指定します。

[04-prefilter.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/04-prefilter.sql)

### 最も近い実測値と補間値を比べる {#nearest-or-interpolate}

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
NEAREST JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
TOLERANCE 1s TIE LAST BY s.seq
ORDER BY c.ts;
```

| 条件 | 10:00:00 | 10:05:00 |
|---|---:|---:|
| `NEAREST` · `TOLERANCE 1s` | 10 | 20 |
| `INTERPOLATE` · `MAX GAP 1s` | NULL | NULL |
| `INTERPOLATE` · `MAX GAP 2s` | 12 | 23 |

前後の距離が等しい場合、[NEAREST](/ja/dbms-v2/query/joins/nearest/#example-6) は過去を選びます。`TIE` は同じ時刻の複数の観測に適用します。

[05-nearest.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/05-nearest.sql) ·
[06-boundaries.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/06-boundaries.sql) ·
[07-tie.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/07-tie.sql)

`06-boundaries.sql` の先頭行は完全一致で 10 です。ほかの行は片側の観測なし、許容間隔超過、NULL キーまたは未登録タグのため NULL です。

`SUMMARIZED` 列には NULL を挿入できません。片側の値が NULL の場合は右入力に別の LOG テーブル `DOC_GAP_NULL` を使って確認します。補間値は NULL です。

`07-tie.sql` ではタグ C の同じ時刻の連番 7 と 8 の値が 10 と 12 です。未来の値 14 と補間すると `TIE FIRST BY s.seq` は 12、`TIE LAST BY s.seq` は 13 になります。

[08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql) ·
[09-cleanup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/09-cleanup.sql)

`08-performance.sql` は別データを使用する任意の実習です。基本の実習を終えたら `09-cleanup.sql` の削除対象名を確認し、自分で作成した 2 つのテーブルだけを削除します。
