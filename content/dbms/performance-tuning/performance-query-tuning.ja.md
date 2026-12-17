---
type: docs
title: '16.5 クエリと分析の性能調整'
weight: 140
toc: true
aliases:
  - /dbms/performance-tuning/query-analysis/
  - /dbms-9.0/performance-tuning/performance-query-tuning/
  - /dbms-9.0/performance-tuning/query-analysis/
---

{{< dbms_since >}}

結果の正確さを維持しながら、読み出す行・パーティションとソート・集計の処理量を減らします。
変更前後は同じデータ、条件、同時実行数で、実行時間と結果件数を比較します。

## 基本原則

1. TAG・LOG のクエリは、必要な時間範囲を先に限定します。
2. 必要な列だけを選び、無制限の `SELECT *` を避けます。
3. 頻出する等価・範囲条件や JOIN キーに適したインデックスを検討します。
4. 繰り返す長期間の TAG 集計には ROLLUP を使用します。
5. ヒントや設定を変える前に `EXPLAIN` で実行計画を確認します。
6. 平均だけでなく遅延分布、読み出し行数、CPU・I/O、同時クエリへの影響を記録します。

## 検証用の例

次の例では LOG テーブルとインデックスを作成し、実行計画と結果を確認してから削除します。

```sql
CREATE LOG TABLE perf_event_demo (
    device_id VARCHAR(32),
    level     VARCHAR(16),
    code      INTEGER,
    message   VARCHAR(100)
);

CREATE INDEX idx_perf_event_code
ON perf_event_demo(code) INDEX_TYPE LSM;

INSERT INTO perf_event_demo VALUES ('DEV-01', 'WARN', 1001, 'temperature high');
INSERT INTO perf_event_demo VALUES ('DEV-02', 'INFO', 1000, 'started');
EXEC TABLE_FLUSH(perf_event_demo);

EXPLAIN
SELECT device_id, level, message
FROM perf_event_demo
WHERE code = 1001
  AND _ARRIVAL_TIME >= NOW - 60000000000;

SELECT device_id, level, message
FROM perf_event_demo
WHERE code = 1001
  AND _ARRIVAL_TIME >= NOW - 60000000000;

DROP TABLE perf_event_demo;
```

少量のサンプルから、インデックススキャンが常に速いと結論付けないでください。運用に近いデータ分布と
条件の選択性で、作成前後を比較します。

<a id="performance-tuning-select"></a>
<a id="select-join-optimizer"></a>

## SELECT と JOIN

- 大きな元テーブルは時間・キー条件で先に絞り込みます。
- 結合キーの型と長さは値域全体に合わせて統一します。既存の整数キーを変換する前に[補間結合の条件](#interpolate-key-cost)を確認します。
- WHERE の列を関数で包み、インデックス範囲を使えなくしていないか確認します。
- outer JOIN を inner JOIN に変える前に、NULL で補完された行が失われないか比較します。
- 結果順序が必要なら `ORDER BY` を明示します。
- ページ分割では、大きな OFFSET より業務キー・時刻による継続読み出しを検討します。

オプティマイザーが SQL に書かれたテーブル順序に従うとは限りません。結合順序を強制するヒントは、
統計やデータ分布の変化で逆効果になる場合があるため、実行計画と結果を併せて検証します。

[TAG テーブルの補間](#tag-interpolate-plan) ·
[TAG テーブルで特定のセンサーの値を補間する](../../time-series-sql/joins/interpolate/#tag-interpolation)

### 複数の INNER JOIN の結合条件

新しいテーブルごとに、どの入力のどのキーと結ぶかを確認します。同じ ID が片側に2行、反対側に3行あれば、ID
だけの比較では6通りになります。装置キーも必要な関係なら条件に加えます。外部結合のフィルターを移す場合は一致しない行の扱いを確認します。
[複数の INNER JOIN で前のテーブルを参照する](../../reference/sql/syntax/select-syntax/#multi-inner-join)

### 補間結合のキー分布と実行コスト {#interpolate-key-cost}

[工場別の装置の例](../../time-series-sql/joins/interpolate/#factory-device)のように識別に必要なキーをすべて指定します。工場間で装置番号を再利用するとき、装置番号だけで結合すると他の工場の観測が混ざる場合があります。

| 通常のメモリ内探索 | 確認内容 |
|---|---|
| 多数の装置に分散 | 整数列の直接等価比較で候補を絞れます。 |
| 整数複合キー | 整数列の等価条件だけを `AND` で結ぶ場合は複数キーを併用できます。 |
| 同一キーに集中 | 候補が多いままでも [UTC の検証](../../time-series-sql/provenance/#interpolate-clock)を繰り返す処理を減らせる場合があります。 |

`ON` 内の計算式や浮動小数点型・DECIMAL
の混在に同じ最適化を想定しないでください。[派生入力](../../time-series-sql/joins/interpolate/#derived-integer-key)の整数出力列の直接比較とは区別します。TAG
の直接探索と時間インデックス再探索には[別の条件](#tag-interpolate-plan)があります。

### 同一キーに観測が集中する場合 {#splice-cost}

SPLICE JOIN では両入力の行数と装置別の行数を確認します。同じ行数でも、1つのキーに集中した場合と複数のキーに分散した場合で比較コストが変わります。

1. 装置 ID の型を揃え、`ON a.k = b.k` のように列同士を直接比較します。装置を識別する条件はすべて残します。
2. [単一キー最適化](../../time-series-sql/joins/splice/#key-cost) は繰り返しの比較を減らします。キーの分類と時刻順の整列にはメモリと時間が必要です。
3. 出典やクロックの設定を揃えます。出力行数と引き継いだ値を確認し、結果の受信や画面表示を含めるかどうかも揃えて時間を比較します。

## EXPLAIN の利用

`EXPLAIN` はクエリを実行せずに計画を表示します。`EXPLAIN FULL` は実際にクエリーを実行するため、
運用負荷のない限定的な環境で使用します。

実行計画では次を確認します。

| 項目 | 確認する問い |
|------|------|
| 対象テーブル | 意図したテーブルとビューが選ばれているか |
| スキャン方式 | 条件とインデックスに適したアクセス経路か |
| 時間範囲 | TAG・LOG のパーティション範囲が限定されるか |
| JOIN | 大きな入力に対して不要な結合が行われていないか |
| ソート・集計 | 大きな中間結果をソート・マテリアライズしていないか |

バージョンで変わり得る内部オブジェクト ID や実行計画全体の文字列を自動検査の固定値にしないでください。
テーブル名、スキャン方式、主要条件など、意味が安定した要素を検査します。

<a id="performance-cte"></a>

### ウィンドウ関数の処理時間を確認する {#window-timing}

[ウィンドウ集計の実習ファイル](/assets/dbms-9.0/time-series-sql/window-aggregate/samples.zip) ·
[06-explain.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/06-explain.sql)

DB サーバーの空の `/srv/dfq/window-aggregate` に ZIP を展開し、必要に応じて `READ` のパスを変更します。`WIN4718` が未使用の実習 DB で
`06-explain.sql` または以下の SQL を実行します。1 から 10,000 までの整数を格納し、先頭 5,011 行を比較します。

```sql
CREATE LOG TABLE WIN4718 (K INTEGER, TS DATETIME);
INSERT INTO WIN4718 SELECT id, FROM_TIMESTAMP(id*1000000000)
FROM READ('/srv/dfq/window-aggregate/window.csv','format=csv','header=true','type.id=LONG');
EXEC TABLE_FLUSH(WIN4718);
EXPLAIN FULL SELECT K,LAG(K,1) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,SUM(K) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,COUNT(*) OVER() AS VAL FROM WIN4718 WHERE K<=5011;
```

実行計画の `CURSOR_FETCH_WINDOW_SORT` 行で `ACCUM(ms)` を比較します。整列順に行を取得する処理も含みます。集計演算だけの時間や SQL 全体の経過時間とは異なります。

同じ入力でウィンドウ関数を1つずつ調べます。各文を一度予備実行し、3回以上実行して中央値を比較します。上限を 500、1,000、2,000、5,011、10,000 と変える場合は3文で同じ値を使います。

結果の確認には `EXPLAIN FULL` を外し、SELECT の末尾に `ORDER BY K` を加えます。以下は 1 から N の整数が各1回ずつある場合です。

| 関数 | K 番目の行 | K = N = 5,011 |
|---|---|---:|
| `LAG(K, 1)` | 先頭は NULL、以降は K − 1 | 5,010 |
| `SUM(K)` | K × (K + 1) ÷ 2 | 12,557,566 |
| `COUNT(*)` | N | 5,011 |

```sql
DROP TABLE WIN4718;
```

### SPLICE JOIN の範囲探索と直前の観測 {#splice-plan}

[キーの繰り返し比較を減らす処理](#splice-cost)と入力時刻の範囲制限は別です。2テーブルを単一列の等価条件で直接結合し、`WHERE` で `=` または `IN`
により有限のキー集合を指定して両時間軸の上下限を確定できる場合は範囲探索を利用できます。

初期状態を決めるために、キーごとに開始直前の観測時刻の候補もすべて読みます。同時刻の行は TIE で代表を決めるために必要です。これらは初期状態として使い、独立したイベントとしては出力しません。

`EXPLAIN` の `SPLICE JOIN (BOUNDED INPUT, PREDECESSOR)` は入力範囲の制限を示します。実際のインデックス利用は下位の `KEY RANGE` と
`INDEX SCAN` で確認します。`EXPLAIN FULL` は実際に照会を実行します。TAG では `SM_CURSOR_READ_FETCH`、LOG では
`SM_CURSOR_READ` も確認します。[フィルターの位置](../../time-series-sql/joins/splice/#splice-range)

### 補間結合の実行計画を比較する

両側が派生入力の場合、`EXPLAIN` で `TIME JOIN`、`INLINE VIEW`、`FULL SCAN` の表示が同じでも候補比較のコストが異なることがあります。計画名だけでは
`ON` の評価回数は分かりません。

入力行数とキーの分布を確認し、時刻が完全一致する場合と実際に補間する場合を分けて比較します。同じクロック設定で結果の件数と値を確認し、全行の受信を含む実行時間とメモリ使用量を繰り返し測定します。

### TAG テーブルの補間 {#tag-interpolate-plan}

[基本実習](../../time-series-sql/joins/interpolate/#endpoint-range)の `EXPLAIN FULL` で右側の TAG
テーブルの時間インデックス探索を確認します。実際に実行するため、小規模な入力から始めます。

| 実行計画 | 確認内容 |
|---|---|
| `PROBES` | インデックスの探索回数 |
| `RHS_ROWS` | 探索で読んだ右入力の行数 |
| `RANGE` | 最初の3探索の範囲。エポックからのナノ秒 |
| `OMITTED_RANGES` | 表示を省略した範囲数 |
| `STMT_PEAK_BYTES_AT_PROBE` | 探索時点までの文の最大メモリ使用量（バイト） |

[TAG 補間の実習ファイル](/assets/dbms-9.0/time-series-sql/tag-interpolate/samples.zip) ·
[08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql)

DB サーバーの空の `/srv/dfq/tag-interpolate` に ZIP を展開し、実習専用 DB で `08-performance.sql` を実行します。1秒ごとに A と B
を交互に記録した2万行のうち、A は奇数秒の1万行です。基準時刻はエポックから10,000秒です。

| 条件 | RHS_ROWS | LAT |
|---|---:|---:|
| `NEAREST … TOLERANCE 30s` | 30 | 9999 |
| `INTERPOLATE … MAX GAP 30s` | 30 | 10000 |
| `INTERPOLATE … MAX GAP 5s` | 6 | 10000 |

このデータでは前後5秒以内に A が各3行あります。どちらの補間も 9,999 秒と 10,001 秒の値を使います。表の読み取り行数はこのデータと実行計画での観測値です。

`ERR-00132` が出たら基準行数、等価結合キー、時間インデックスの利用を確認します。片側に候補がなければ探索が広がる場合があります。`MAX_QPX_MEM`
を変更する前に[両側の観測を残す時間条件](../../time-series-sql/joins/interpolate/#prefilter)を検討します。

## CTE

CTE は複雑なクエリを読みやすくしますが、自動的に性能を改善するわけではありません。同じ CTE の再評価、
CTE 内へのフィルター適用、大きな中間結果の生成を実行計画で確認します。DBMS 9.0の
Standard Editionは非再帰CTEとWITH RECURSIVEをサポートします。

構文と例は [CTE](/dbms/reference/sql/syntax/cte-syntax/)を参照してください。

<a id="performance-operators-tuning"></a>

## 検索演算子

| 条件 | 確認事項 |
|------|------|
| 等価・範囲比較 | 列の型とインデックスタイプが適合するか |
| `LIKE 'prefix%'` | 前方一致検索と文字列インデックスを利用するか |
| 先頭ワイルドカード | 全体スキャンのコストを許容できるか |
| `SEARCH`・`ESEARCH` | KEYWORD インデックスと構文が適合するか |
| `REGEXP` | 時間条件や他のインデックス条件で先に候補行を絞ったか |
| JSON パス | テーブルタイプと JSON インデックスの対応を確認したか |
| IP 範囲 | IPV4・IPV6 型とインデックスの対応を確認したか |

条件の正確な意味とインデックス利用条件は
[SEARCH・ESEARCH・REGEXP](/dbms/reference/sql/syntax/search-esearch-regexp-syntax/)と
[JSON 演算子](/dbms/reference/sql/functions/operators-json/)を参照してください。

<a id="performance-window-functions-considerations-pivot"></a>

<a id="window-function과-pivot"></a>

## ウィンドウ関数と PIVOT

ウィンドウのパーティションやソートキーが大きいと、ソート・メモリコストが増えることがあります。
まず時間と業務キーで入力を絞り、同じウィンドウを重複計算していないか確認します。
PIVOT は出力カテゴリ数を限定し、想定外カテゴリの処理方法を決めます。

構文は[ウィンドウ関数](/dbms/reference/sql/syntax/window-function-over-syntax/)と
[PIVOT](/dbms/reference/sql/syntax/pivot-syntax/)を参照してください。

### 集計目的に合わせてフレームを選ぶ {#window-frame-cost}

Machbase 9.0 Standard Edition はパーティション全体の `COUNT(*)` と `COUNT(expr)`
を各パーティションで一度計算し、結果を再利用します。総件数を表示するときはウィンドウ内の整列を省き、表示順を SELECT 末尾の `ORDER BY` で指定します。

先頭から現在行までの数値型の `SUM` は新しい値だけを加算します。移動合計は出力行ごとにフレームを再走査するので、必要な幅を指定します。

| フレーム | 現在行を含む最大行数 |
|---|---:|
| `ROWS CURRENT ROW` | 1 |
| `ROWS 9 PRECEDING` | 10 |
| `ROWS 99 PRECEDING` | 100 |
| `ROWS 999 PRECEDING` | 1,000 |

`WHERE`
で入力を絞ると件数や累積和も変わります。先に[集計範囲と表示範囲](../../time-series-sql/rows/#filter-scope)を確認します。行の保持とソートには別途メモリが必要です。

[全体件数と累積和](../../reference/sql/syntax/window-function-over-syntax/#window-aggregate) ·
[ウィンドウ関数の処理時間を確認する](#window-timing)

### 同じウィンドウ呼び出しを繰り返す場合 {#window-reuse}

Machbase 9.0 Standard Edition は通常の SELECT 式で同じ単純な `LAG` または `LEAD`
が連続する場合に直前の結果を再利用できます。入力列、整数リテラルのオフセット、分割キー、整列キー、方向、NULL の順序がすべて一致する必要があります。

複雑な引数、動的なオフセット、間に別のウィンドウがある場合、ROWS
や出典追跡では同じ再利用を想定しないでください。[変化量と絶対値の例](../../reference/sql/syntax/window-function-over-syntax/#window-expressions)で両方式の値と
NULL の位置を比べてから[処理時間](#window-timing)を確認します。

### 長い TEXT キーのメモリ使用量 {#text-window-memory}

長い TEXT キーは同じ値が繰り返されても行ごとに保持します。パーティションが少なくても、行数やキー長が増えると `MAX_QPX_MEM` を超えることがあります。

たとえば 40,001 バイトのキーを 2,048 行で保持すると、2トピックの繰り返しでもキーだけで約 78.1 MiB です。ソートや結果処理にもメモリを使います。

1. 比較に必要な直前の行も含め、時刻と装置の範囲を決めます。
2. 長いトピックが繰り返される場合は一対一に対応する数値 ID を使います。接頭辞だけにするとパーティションが混ざることがあります。
3. 同一データで変更前後の行数、直前の値、実行時間、サーバーのメモリ使用量を比較します。

[TEXT でパーティションを分ける](../../reference/sql/syntax/window-function-over-syntax/#text-partition)

## 変更前後のチェックリスト

- 結果行数と NULL 分布が同じか。
- 同じ時間範囲とタイムゾーンを使っているか。
- コールド・ウォームキャッシュを区別したか。
- 単独実行だけでなく同時クエリでも比較したか。
- 入力スループットやメモリへの副作用がないか。
- ロールバック用の DDL・設定値と基準測定値を記録したか。

<a id="관련-sql-정본"></a>

## 関連 SQL 文書

| トピック | 詳細文書 |
|---|---|
| SELECT・時間条件 | [SELECT 構文](/dbms/reference/sql/syntax/select-syntax/) |
| VIEW・CTE・集合演算 | [SQL 構文リファレンス](/dbms/reference/sql/syntax/) |
| ヒント | [SELECT ヒント](/dbms/reference/sql/syntax/select-hint-syntax/) |
| 関数・集計 | [関数リファレンス](/dbms/reference/sql/functions/) |

## TRANSACTIONインデックスの順序とLIMIT

Linux Standard Editionでは、単一TRANSACTIONテーブルの等価条件と整列キーが複合B-treeの順序に合うと、
インデックス順で読めます。最終条件を通過した行がLIMITに達したら終了し、全体ソートと不要な候補読込を減らします。
次は専用の実習DBで実行してください。同名オブジェクトがあれば別名にします。

```sql
CREATE TRANSACTION TABLE SORT_SAMPLE(
 ID VARCHAR(40) PRIMARY KEY,KIND VARCHAR(16),WS VARCHAR(40),BODY TEXT
);
CREATE INDEX I_SORT_SAMPLE ON SORT_SAMPLE(KIND,WS,ID) INDEX_TYPE BTREE;
INSERT INTO SORT_SAMPLE VALUES('0003','job','w1','세 번째');
INSERT INTO SORT_SAMPLE VALUES('0001','job','w1','첫 번째');
INSERT INTO SORT_SAMPLE VALUES('0002','job','w1','두 번째');
EXPLAIN SELECT ID,LENGTH(BODY) FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' AND ID>'0002' ORDER BY ID LIMIT 2;
```

最初の照会は0001、0002、最後のキー以降の照会は0003を返します。
等価条件のKINDとWSを先に置き、整列キーIDを続けています。
確認後は、自分で作ったテーブルだけをDROP TABLE SORT_SAMPLEで削除してください。

### 適用条件と実行計画

- 単一テーブルの直接的な符号付き整数/VARCHARキーと、同方向のASCまたはDESCが対象です。
- JOIN、集計、ウィンドウ、ROWNUM/SERIESNUM、サブクエリー、整列式、昇降順の混在は従来経路を使います。
- SELECTのLENGTH、CAST、定数と、整列キーそのものに適用する式は区別してください。
- ORDERED INDEX、方向とキー、FILTER=QP_FINAL、EARLY_STOP=QP_LIMITを確認します。
  残余条件で除外される行があれば、返却件数より多くの候補を読みます。

深いOFFSETは先頭からの行を通過する必要があります。
OFFSET 4000、LIMIT 200なら4200行を通るため、連続する一覧では最後のキー以降を指定する方が有利な場合があります。
例では一意のIDを使います。重複キーでページを分ける場合は一意キーも整列し、
前ページ末尾のキーの組に合う条件で欠落と重複を防いでください。
VARCHAR整列の補助情報はインデックス容量、書込・構築コストを増やします。
結果、計画、全件fetchまでの時間を比較してください。これはベクトルANNの最適化ではありません。

## 再帰CTEの実行計画

{{< dbms_since "v9.0.0" >}}

EXPLAINは実行前の計画、EXPLAIN FULLは実際の実行です。
大きな関係グラフではFULLにも本来の問い合わせと同じリソースが必要です。

| 表示 | 意味 |
|---|---|
| RECURSIVE CTE WORK | 再帰termが読む直前の作業集合 |
| RECURSIVE CTE RESULT | consumerが読む累積結果 |
| ITERATIONS / ROWS / DUPLICATES | 実行後の反復、行、重複の統計 |

実行前の0を予想行数と解釈しないでください。
UNION ALLのDUPLICATES=0は、重複なしではなく累積重複除去を数えていないことを示します。
同じ再帰producerは累積結果を共有しますが、通常の非再帰CTEまで1回だけ計算される保証はありません。
深さ、パス幅、読込一貫性、メモリ制約は[再帰照会の運用](../../ai-search-graphrag/operations/)も参照してください。

### 階層の探索結果で TAG を照会する

ダッシュボードでは起点と期間をバインドし、探索に必要な列だけを残します。
同じセンサーに複数の経路がある場合、測定値を一度だけ数えるには `IN`、経路別には `JOIN` を使います。
センサー名は大文字小文字と書式をそろえて直接比較し、測定時刻の範囲を指定します。

`VOLATILE FULL SCAN` は登録情報だけを読む場合があります。測定値の範囲は
`KEYVALUE INDEX SCAN` の `KEY RANGE` で名前と時間条件を確認します。再帰結果はメモリに保存されます。
循環を避け、深さを制限します。`MAX_QPX_MEM` や `QUERY_TIMEOUT` の超過、実行のキャンセルでエラー終了します。

[建物別のセンサー集計実習](../../tag-table-usage/patterns-scenarios/#building-sensors)

## DFQファイル照会の処理量

{{< dbms_since "v9.0.0" >}}

prepare時の推論、sourceのopen/decode、SQL分析、全体fetchを分けて測定します。
小さいLIMITでも全体スキーマ推論やTEXTソートのコストが残る場合があります。
対応するソート・集計はメモリ予算に応じて一時ディスクを使いますが、全デコーダーが同じspill方針ではありません。
EXPLAIN FULLは実際に問い合わせを実行します。[DFQ運用](../../dfq/operations/)を参照してください。

### MCAP メッセージを数える場合

- 件数だけが必要なら [COUNT(*) 単独](../../dfq/formats/mcap/#count-messages)で集計します。不要な ROS 2 `uint8[]` の TEXT 変換を省ける場合があります。
- `COUNT(data)` は NULL を除き、`decode=none` は本文の解釈を無効にします。集計対象と[エラー検出範囲](../../dfq/troubleshooting/#mcap-decode-errors)を揃えて比較します。
- 同じファイルと SQL で複数回実行し、中央値を比較します。[EXPLAIN FULL](../../dfq/operations/#source-bytes) は別に実行します。入力量が同じでも結果を作る処理で実行時間は変わります。

## ページ境界

{{< dbms_since "v9.0.0" >}}

OFFSET は読み飛ばす件数、FETCH は取得件数です。測定時刻が重なる場合は一意なキーを追加します。

[SELECT](../../reference/sql/syntax/select-syntax/)
