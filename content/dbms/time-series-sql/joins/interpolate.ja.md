---
type: docs
title: '14.1.4 INTERPOLATE JOIN: 実測値の間を線形補間する'
weight: 40
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/interpolate/
---

{{< dbms_since "v9.0.0" >}}

前の3種類のJOINは、保存された観測を1つ**選択**します。
INTERPOLATE JOINは、基準時刻を挟む2つの実測値から値を**計算**します。
温度や圧力のように連続的に変化する信号について、イベント発生時の値を推定できます。

返される値は実測値ではありません。元の観測と混在させると、測定していない値を
測定済みと誤認しやすくなります。補間した行を区別するには
[SOURCEとPROVENANCE](../../provenance/)を併用してください。
状態コードやバルブの開閉など、中間値に意味がない信号にはASOFまたはLTを使います。

21秒の値は `324 + (484 - 324) × (21 - 18) / (22 - 18) = 444` です。

`MAX GAP` は、**左右の実測時刻の間隔全体**に対する上限です。
基準時刻から各実測時刻までの許容半径ではありません。21秒から左右が3秒と1秒離れていても、
判定する間隔は4秒です。上限と等しい間隔は許可されます（例2）。

同じ時刻の実測値があれば、その値を使い、もう一方の実測値は必要ありません。
完全一致がなく、片側の実測値がない場合や間隔が上限を超える場合はNULLになります。
端の値を延長する外挿は行いません。

```text
09:59:59        10:00:00        10:00:01
   ●───────────────┼───────────────●
  V=10            V=?            V=14
   └────────────── 2 s ────────────┘
```

基準時刻 10:00:00 は2つの観測の中間です。`MAX GAP 2s` の結果は `10 + (14 - 10) × 1/2 = 12` です。`MAX GAP 1s`
では各観測が基準時刻から1秒でも、観測間が2秒なので NULL になります。

[TAG 実習](#tag-interpolation) · [実行計画](#endpoint-range) · [時間範囲の制限](#prefilter)

[工場と装置を組み合わせて識別する](#factory-device) · [派生入力の整数キー](#derived-integer-key)

完全一致があればその時刻の同順位を解消します。一致しなければ両端を個別に確認します。`ERR-02391` の `left endpoint` は基準時刻以前、`right endpoint`
はそれより後の観測です。`MAX GAP` は間隔を制限し、`TIE` は各端点の候補を選びます。
[同順位の解消方法](../../../troubleshooting/tie-conflict/#resolve)

## 型と入力範囲

数値スカラーと、実際の長さが等しい数値ARRAYを補間します。
整数、FLOAT、DOUBLEの結果はDOUBLEに、数値ARRAYはDOUBLE ARRAYに昇格します。
DECIMALは整数桁を維持しながら補間用の精度を拡張します。文字列は補間しません。
端点の値がNULLの場合、その値は補間できません。

右入力から直接参照できる出力は、`COLUMNS` に指定した列に限られます（例8）。
補間しない列を暗黙に取得することはありません。
右入力を時刻で絞る場合は[基準区間の前後の観測](#prefilter)を残します。

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](../../../reference/sql/syntax/time-series-join-syntax/)
を参照してください。[共通の準備と後片付け](../../#실습-준비)に従い、setup.sql を実行してから例 1〜8 を試します。

ARRAYの両端点は、実際の要素数が等しくなければなりません。
宣言上限が同じでも実際の長さが異なると補間エラーになります。
長さが等しい配列は要素ごとに補間し、NULL要素の位置を維持します。

### 異なる整数型のキーで補間する {#integer-keys}

Machbase 9.0 Standard Edition の `INTERPOLATE JOIN` は、型が異なる整数キーを直接比較できます。例えば要求側の `INTEGER` と観測側の
`LONG` を `ON L.DEVICE_ID = R.DEVICE_ID` で結合します。

メモリ内の通常探索では次の6型の列を直接等価比較すると、候補を絞り込めます。表は `ON` のキー型です。`COLUMNS` で補間する測定値の型は別に選びます。

| バイト数 | 符号付き | 符号なし |
|---:|---|---|
| 2 | `SHORT` | `USHORT` |
| 4 | `INTEGER` | `UINTEGER` |
| 8 | `LONG` | `ULONG` |

`INTEGER` の 7 と `UINTEGER` の 7 は一致します。負数は符号なし整数と一致しません。同じビット列でも数値の違いを区別します。キーが NULL の場合、両側が NULL
でも一致しません。

`CAST(R.DEVICE_ID AS INTEGER)` で幅を狭めると大きな ID
を保持できないことがあります。[整数の値域](../../../reference/sql/types/#integer-join-key)を保ってください。[TAG 時間インデックス探索](#endpoint-range)には別の条件があります。

### 工場と装置を組み合わせて識別する {#factory-device}

[整数キー補間の実習ファイル](/assets/dbms-9.0/time-series-sql/interpolate-key/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/01-setup.sql) ·
[02-mixed-key.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/02-mixed-key.sql) ·
[04-cleanup.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/04-cleanup.sql)

工場 1 と工場 2 はどちらも装置番号 7 を使います。装置番号だけでは他の工場の値が混ざるので工場番号も比較します。例 1〜8 および TAG 実習とは独立した例です。テーブル名が未使用の実習
DB で実行してください。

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

工場 1 の装置 7 には 20 ms の観測が2件あります。`TIE LAST BY R.SEQ` は連番が最大の 3 番の値 30 を選びます。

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

| ID | V | 選択理由 |
|---:|---:|---|
| 1 | 20 | 工場 1 の実測値の間を補間します。10 ms の 99 は工場 2 の値です。 |
| 2 | 30 | 20 ms に完全一致するため SEQ 3 の値を使います。 |
| 3 | NULL | 工場 3 の観測がないため要求行を残します。 |

両端の間隔は `MAX GAP 20ms` と等しく許容されます。10 ms の値は `10 + (30 - 10) × 10 / 20 = 20` です。終了後にこの例で作成した2テーブルを削除します。

```sql
DROP TABLE REQUESTS4720;
DROP TABLE OBSERVATIONS4720;
```

### 派生入力で区間キーを作る {#derived-integer-key}

[03-derived-key.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/03-derived-key.sql) ·
[期待結果](/assets/dbms-9.0/time-series-sql/interpolate-key/expected.json)

派生テーブルで計算した整数列を `ON L.K = R.K` で直接比較できます。整数列同士の等価条件だけを `AND` で結ぶ場合、複数のキーをまとめて候補を絞り込めます。

`03-derived-key.sql` は独立した実習です。DB サーバーの空の `/srv/dfq/interpolate-key` に ZIP を展開し、`KEYS4720` が未使用の実習
DB で実行します。スクリプトは `keys.csv` を読み、以下の照会後にテーブルを削除します。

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

このファイルは毎秒 `SEQ` が 1 ずつ増えるので、`FLOOR(SEQ/30.0)` が 30 秒の区間を表します。連番 29 はキー 0、30 はキー 1
です。不規則な測定では連番だけで時間区間を決められません。

左右が同じテーブルを読むため全 3,601 行が時刻に完全一致し、`V = SEQ`
です。[キー分布と性能](../../../performance-tuning/performance-query-tuning/#interpolate-key-cost) ·
[UTC とクロックエラー](../../provenance/#interpolate-clock)

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [共通データの実測値を補間する](#example-1) | 正常系 |
| 2 | [MAX GAPと等しい間隔を許可する](#example-2) | 正常系 |
| 3 | [最大間隔を超える補間はNULLになる](#example-3) | 正常系 |
| 4 | [完全一致にはもう一方の端点が不要](#example-4) | 正常系 |
| 5 | [ARRAYとDECIMALを補間する](#example-5) | 正常系 |
| 6 | [右入力が空でも左の行を残す](#example-6) | 正常系 |
| 7 | [0のMAX GAPは指定できない](#example-7) | エラー確認 |
| 8 | [COLUMNSにない右入力の列は直接選択できない](#example-8) | エラー確認 |

## 1. 共通データの実測値を補間する {#example-1}

10秒と30秒には同時刻の実測があり、100と900をそのまま使います。
21秒は18秒（324）と22秒（484）から444、41秒は38秒（1444）と42秒（1764）から1684、
46秒は44秒（1936）と48秒（2304）から2120になります。
60秒は右側の実測がなくNULLです。最後の値を延長して外挿することはありません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 120s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | EVENT_S | INTERPOLATED_VALUE |
| --- | --- | --- |
| 1 | 10 | 100 |
| 2 | 21 | 444 |
| 3 | 30 | 900 |
| 4 | 41 | 1684 |
| 5 | 46 | 2120 |
| 6 | 60 | NULL |

## 2. MAX GAPと等しい間隔を許可する {#example-2}

補間に使う3組は18〜22秒、38〜42秒、44〜48秒で、いずれも間隔は4秒です。
`MAX GAP 4s` は境界を含むため、例1と同じ結果になります。
上限値を含むことを確認する際の基準として使えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | 444 |
| 3 | 900 |
| 4 | 1684 |
| 5 | 2120 |
| 6 | NULL |

## 3. 最大間隔を超える補間はNULLになる {#example-3}

`MAX GAP 3s` に縮めると、4秒間隔の3組はすべて上限を超え、21、41、46秒はNULLになります。
10秒と30秒には同時刻の実測があり、もう一方の実測が不要なため値が残ります。
観測の少ない区間を無理に補間しないよう、`MAX GAP` は実際の収集周期に合わせて指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 3s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | NULL |
| 3 | 900 |
| 4 | NULL |
| 5 | NULL |
| 6 | NULL |

## 4. 完全一致にはもう一方の端点が不要 {#example-4}

`MAX GAP` を1ナノ秒まで縮めても10秒のイベントは100を返します。
同時刻の実測があれば補間は不要で、もう一方の実測を探さないためです。
`MAX GAP` は補間が必要な場合に適用されます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 1ns WHERE e.ID=1;
```

結果は**1行**です。

| ID | VALUE |
| --- | --- |
| 1 | 100 |

## 5. ARRAYとDECIMALを補間する {#example-5}

数値スカラーだけでなく、数値ARRAYとDECIMALも補間できます。
ID 1は0秒と2秒の中間なので、Vは20と24の間の22、ARRAYは `[0,10]` と `[2,12]` を
要素ごとに補間した `[1.0, 11.0]`、DECIMALは20.50と24.50の間の22.5になります。
ID 2は2秒と5秒の間の3秒地点で、Vは26です。

ID 3は最後の実測である5秒より後の9秒なので右端点がなく、ID 4はKが2で対応する右入力がないため、
どちらもNULLになります。整数とARRAYはDOUBLE系に昇格し、DECIMALは整数桁を維持して精度を拡張します。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/05.json)

```sql
SELECT l.ID,r.V,r.AR,r.D FROM TS13_REF l TIMESTAMP(TIME) WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_RAW r TIMESTAMP(TIME) WITH SOURCE(ID(ID)) ON l.K=r.K COLUMNS(r.V,r.AR,r.D) MAX GAP 4s ORDER BY l.ID;
```

結果は**4行**です。

| ID | V | AR | D |
| --- | --- | --- | --- |
| 1 | 22 | [1.0, 11.0] | 22.500000000000000 |
| 2 | 26 | [3.0, 13.0] | 26.500000000000000 |
| 3 | NULL | NULL | NULL |
| 4 | NULL | NULL | NULL |

## 6. 右入力が空でも左の行を残す {#example-6}

右入力を `ID<0` で絞り、0行にしています。
左のイベントは残り、値だけがNULLになります。
補間の根拠がない値を0や直前値で自動的に置き換えることはありません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN (SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE ID<0) m TIMESTAMP(TIME) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2;
```

結果は**1行**です。

| ID | VALUE |
| --- | --- |
| 2 | NULL |

## 7. 0のMAX GAPは指定できない {#example-7}

`MAX GAP` は0より大きい値が必要です。0では補間を許可する区間がなく、指定は拒否されます。
`5m` のような正の固定期間、または括弧内に正の整数ナノ秒式を指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 0s;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2379 - INTERPOLATE JOIN MAX GAP requires a positive fixed duration, such as 5m, or a positive integer nanosecond expression in parentheses.
```

## 8. COLUMNSにない右入力の列は直接選択できない {#example-8}

`COLUMNS(m.VALUE)` にVALUEだけを指定し、SELECTで `m.ID` も参照するとエラーになります。
補間値は2つの実測値から計算した値なので、出所を1つの元行IDで表せないためです。
状態コードなど補間できない列が必要な場合は、[ASOF](../asof/)または[LT](../lt/)で別に取得してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/interpolate/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/08.json)

```sql
SELECT e.ID,m.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2378 - Column (m.ID) is unavailable after INTERPOLATE JOIN. Use an output column from COLUMNS or a supported join key.
```

## TAG テーブルで特定のセンサーの値を補間する {#tag-interpolation}

[TAG 補間の実習ファイル](/assets/dbms-9.0/time-series-sql/tag-interpolate/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/01-setup.sql) ·
[02-basic.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/02-basic.sql)

Machbase 9.0 Standard Edition で2つの時刻のセンサー A の値を求めます。例 1〜8 とは独立した実習です。新しい実習用 DB で `01-setup.sql`
または以下の準備 SQL を一度だけ実行します。同名のテーブルがある場合は別の名前を使います。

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

`TIMESTAMP(ts)` で各入力の時間軸を指定し、`COLUMNS(s.v)` で補間する値を選びます。同じ時刻に複数の観測がある場合は `TIE LAST BY s.seq`
で最大の連番を選びます。

| 基準時刻 | 前後の実測値 | MAX GAP 2s | MAX GAP 1s |
|---|---|---:|---:|
| 10:00:00 | 10, 14 | 12 | NULL |
| 10:05:00 | 20, 26 | 23 | NULL |

`02-basic.sql` は両条件を順に実行します。上限を1秒にしても基準行は2行とも残ります。

### 時間インデックスの探索を確認する {#endpoint-range}

右側の TAG
名と同じ型のキーを等価条件で結び、時間インデックスに上限と下限を適用できると、基準時刻の前後を探索できます。左入力で直接投影した文字列定数も対象です。関数や計算式でキーを作る場合は実行計画を確認してください。

1. 基準時刻に一致する実測値があれば、その値を使います。
2. 一致しない場合、まず過去と未来をそれぞれ MAX GAP の範囲で探索します。
3. 前後の観測間の実際の間隔で補間の可否を判断します。

片側に候補がない場合、最も近い観測の重複と出典を確認するため、その方向に探索範囲を広げることがあります。読み取る行数は観測密度や重複によって変わります。

[03-explain.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/03-explain.sql)

上の SELECT に `EXPLAIN FULL` を付け、`TIME JOIN INDEX ENDPOINT RANGE` または
`TIME JOIN INDEX ENDPOINT RANGE REPLAY` を確認します。例の `MAX GAP 2s` の実行結果から抜粋しています。

```text
PROBES=6 RHS_ROWS=4
```

2つの基準時刻で一致、過去、未来の探索を各1回行うため合計6回です。右入力から4行を読みました。[大量の TAG 履歴の実行計画](../../../performance-tuning/performance-query-tuning/#tag-interpolate-plan)も参照してください。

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

同じ範囲を右入力のサブクエリーで先に指定することもできます。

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

手動フィルターは候補を除外します。遠い時刻の重複による `TIE` エラーや[出典情報](../../provenance/#gap-sources)も確認する場合は、その観測も残してください。

| この実習の条件 | 実行計画 | 10:00:00 | 10:05:00 |
|---|---|---:|---:|
| 自動探索 | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| `WHERE s.ts BETWEEN …` | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| 右入力のサブクエリー | `TIME JOIN` | 12 | 23 |

両条件とも 09:59:58 から 10:05:02 までを含みます。他の右側の列や他の JOIN には同じ動作を想定しないでください。補間結果を絞り込むには、補間をサブクエリーにして外側の
SELECT で条件を指定します。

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

前後の距離が等しい場合、[NEAREST](../nearest/#example-6) は過去を選びます。`TIE` は同じ時刻の複数の観測に適用します。

[05-nearest.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/05-nearest.sql) ·
[06-boundaries.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/06-boundaries.sql) ·
[07-tie.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/07-tie.sql)

`06-boundaries.sql` の先頭行は完全一致で 10 です。ほかの行は片側の観測なし、許容間隔超過、NULL キーまたは未登録タグのため NULL です。

`SUMMARIZED` 列には NULL を挿入できません。片側の値が NULL の場合は右入力に別の LOG テーブル `DOC_GAP_NULL` を使って確認します。補間値は NULL です。

`07-tie.sql` ではタグ C の同じ時刻の連番 7 と 8 の値が 10 と 12 です。未来の値 14 と補間すると `TIE FIRST BY s.seq` は
12、`TIE LAST BY s.seq` は 13 になります。

[08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql) ·
[09-cleanup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/09-cleanup.sql)

`08-performance.sql` は独立した2万行の実習です。基本実習が終わったら `09-cleanup.sql` で2テーブルを削除します。
