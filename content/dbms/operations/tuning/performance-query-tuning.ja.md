---
type: dbms
title: "クエリの実行計画と時系列分析の負荷"
weight: 50
toc: true
description: "検索条件を変えると、読み取る行も結果の値も変わる場合があります。実行計画と結果をあわせて確認できる例を選んでください。"
aliases:
  - /dbms/performance-tuning/performance-query-tuning/
  - /dbms/performance-tuning/query-analysis/
  - /dbms-9.0/performance-tuning/performance-query-tuning/
  - /dbms-9.0/performance-tuning/query-analysis/
---

{{< dbms_since >}}

{{< sql_syntax name="explain" >}}

| 調べたいこと | 最初に確認する項目 |
|---|---|
| エラーコードを 1 つに絞っても応答が遅い | [LOG インデックスの例](#reproducible-example)、[EXPLAIN の読み方](#use-explain) |
| テーブルを結合すると行数が変わる | [INNER JOIN のキー](#join-conditions-for-multiple-inner-joins)、[SPLICE の直前の観測値](#splice-plan) |
| 補間対象が少ないのに読み取り量が多い | [整数の複合キー](#interpolate-key-cost)、[TAG の時刻インデックス](#tag-interpolate-plan) |
| ウィンドウ関数のソート負荷とメモリ使用量 | [集計フレーム](#window-frame-cost)、[長い TEXT キー](#text-window-memory) |
| 後のページほど取得に時間がかかる | [インデックス順と LIMIT](#transaction-index-order-and-limit) |
| 設備階層をたどって配下の設備を探したい | [再帰 CTE と TAG の結合](#the-execution-plan-of-a-recursive-cte) |
| ファイルの一部を読むだけでも時間がかかる | [ファイルを開く処理、変換処理、検索処理](#the-cost-of-a-dfq-file-query) |

終了条件や時刻フィルターを変更する前に、対象の装置、期間、入力行数、期待する結果を記録します。データ、実行条件、同時実行数をそろえて、変更前後の実行時間と結果の件数を比較します。

## 基本原則 {#key-principles}

1. TAG・LOG のクエリは、必要な時間範囲を先に限定します。
2. 必要な列だけを選び、無制限の `SELECT *` を避けます。
3. 頻出する等価・範囲条件や JOIN キーに適したインデックスを検討します。
4. 繰り返す長期間の TAG 集計には ROLLUP を使用します。
5. ヒントや設定を変える前に `EXPLAIN` で実行計画を確認します。
6. 平均だけでなく遅延分布、読み出し行数、CPU・I/O、同時クエリへの影響を記録します。

## 検証用の例 {#reproducible-example}

直近 1 分間にエラーコード 1001 が発生した装置を検索します。この例ではテーブルとインデックスを作成して削除するため、同名のオブジェクトがない実習専用のデータベースで実行してください。時刻条件にはサーバーが記録した `_ARRIVAL_TIME` を使います。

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

挿入直後で 2 行とも対象期間内にあれば、`DEV-01`、`WARN`、`temperature high` の 1 行が返ります。`DEV-02` はエラーコードが 1000 なので対象外です。手順の途中で 1 分以上経過すると、該当行がなくなることがあります。最後の DROP はこの実習で作成したテーブルにだけ実行してください。

少量のサンプルから、インデックススキャンが常に速いと結論付けないでください。運用に近いデータ分布と条件の選択性で、作成前後を比較します。

<a id="performance-tuning-select"></a>
<a id="select-join-optimizer"></a>

## SELECT と JOIN {#select-and-join}

- 大きな元テーブルは時間・キー条件で先に絞り込みます。
- 結合キーの型と長さは値域全体に合わせて統一します。既存の整数キーを変換する前に[補間結合の条件](#interpolate-key-cost)を確認します。
- WHERE の列を関数で包み、インデックス範囲を使えなくしていないか確認します。
- OUTER JOIN を INNER JOIN に変更する前に、対応する行がない装置が結果から抜け落ちないか確認してください。
- 結果順序が必要なら `ORDER BY` を明示します。
- ページ分割では、大きな OFFSET より業務キー・時刻による継続読み出しを検討します。

オプティマイザーが SQL に書かれたテーブル順序に従うとは限りません。結合順序を強制するヒントは、統計やデータ分布の変化で逆効果になる場合があるため、実行計画と結果を併せて検証します。

[TAG テーブルの補間](#tag-interpolate-plan) · [TAG テーブルで特定のセンサーの値を補間する](/ja/dbms/query/joins/interpolate/#tag-interpolation)

### 複数の INNER JOIN の結合条件 {#join-conditions-for-multiple-inner-joins}

テーブルを追加するたびに、先行するどの入力とどのキーで結合するか確認します。一方に同じ ID の行が 2 行、もう一方に 3 行あると、ID だけの比較では 6 通りの組み合わせができます。装置キーも必要な関係なら条件に加えてください。フィルターの位置を変えたら、OUTER JOIN で必要な不一致行が残るか確認します。[複数の INNER JOIN で先行テーブルを参照する](/ja/dbms/sql/syntax/select-syntax/#multi-inner-join)

### 補間結合のキー分布と実行コスト {#interpolate-key-cost}

[工場別の装置の例](/ja/dbms/query/joins/interpolate/#factory-device)のように識別に必要なキーをすべて指定します。工場間で装置番号を再利用するとき、装置番号だけで結合すると他の工場の観測が混ざる場合があります。

| 通常のメモリ内探索 | 確認内容 |
|---|---|
| 多数の装置に分散 | 整数列の直接等価比較で候補を絞れます。 |
| 整数複合キー | 整数列の等価条件だけを `AND` で結ぶ場合は複数キーを併用できます。 |
| 同一キーに集中 | 候補範囲が広いままでも、[UTC クロックの検証](/ja/dbms/query/provenance/#interpolate-clock)を繰り返す負荷は減る場合があります。 |

`ON` 内の計算式や浮動小数点型・DECIMAL の混在に同じ最適化を想定しないでください。[派生入力](/ja/dbms/query/joins/interpolate/#derived-integer-key)の整数出力列の直接比較とは区別します。TAG の直接探索と時間インデックス再探索には[別の条件](#tag-interpolate-plan)があります。

### 同一キーに観測が集中する場合 {#splice-cost}

SPLICE JOIN で 1 台の装置に観測が集中していたら、両側の総行数とキーごとの行数を調べます。総行数が同じでも、1 つのキーに集中する場合と複数のキーに均等に分散する場合とでは比較の負荷が異なります。

1. 装置 ID の型を揃え、`ON a.k = b.k` のように列同士を直接比較します。装置を識別する条件はすべて残します。
2. [単一キーの最適化](/ja/dbms/query/joins/splice/#key-cost)で比較の繰り返しを減らせます。キーの分類と時刻順のソートには引き続きメモリと
時間が必要です。
3. 出典の追跡やクロックの明示が必要な場合は、設定をそろえて比較します。出力行数と直前の観測値を照合し、全体の時間を測るときは、結果の受信や画面表示を含めるかどうかも統一します。

## EXPLAIN の利用 {#use-explain}

`EXPLAIN` はクエリを実行せずに実行計画を表示します。`EXPLAIN FULL` は実際にクエリを実行するため、本番の処理に影響しない環境で使ってください。

実行計画では次を確認します。

| 項目 | 質問 |
|------|------|
| 対象テーブル | 意図したテーブルとビューが選択されているか |
| スキャン方式 | 条件とインデックスに適したアクセス経路か |
| 時間範囲 | TAG・LOG のパーティション範囲が限定されるか |
| JOIN | 大きな入力に対して不要な結合が行われていないか |
| ソート・集計 | 大きな中間結果の保存やソートが発生しているか |

バージョンで変わり得る内部オブジェクト ID や実行計画全体の文字列を自動検査の固定値にしないでください。テーブル名、スキャン方式、主要条件など、意味が安定した要素を検査します。

<a id="performance-cte"></a>

### ウィンドウ関数の処理時間を確認する {#window-timing}

[ウィンドウ集計の実習ファイル](/assets/dbms/ja/9.0/time-series-sql/window-aggregate/samples.zip) · [06-explain.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/06-explain.sql)

DB サーバーの空のディレクトリ `/srv/dfq/window-aggregate` に ZIP を展開します。別の場所に展開した場合は `READ` のパスを変更してください。`WIN4718` が存在しない実習用データベースで `06-explain.sql` または以下の SQL を実行します。1 から 10,000 までを順に格納し、そのうち 5,011 行で比較します。

```sql
CREATE LOG TABLE WIN4718 (K INTEGER, TS DATETIME);
INSERT INTO WIN4718 SELECT id, FROM_TIMESTAMP(id*1000000000)
FROM READ('/srv/dfq/window-aggregate/window.csv','format=csv','header=true','type.id=LONG');
EXEC TABLE_FLUSH(WIN4718);
EXPLAIN FULL SELECT K,LAG(K,1) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,SUM(K) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,COUNT(*) OVER() AS VAL FROM WIN4718 WHERE K<=5011;
```

実行計画の `CURSOR_FETCH_WINDOW_SORT` 行にある `ACCUM(ms)` を比較します。この時間にはソート順に行を取得する処理も含まれます。集計の計算だけにかかった時間や SQL 全体の経過時間と区別してください。

同じ入力にウィンドウ関数を 1 つずつ適用します。各クエリを 1 回ずつ予備実行したあと、さらに 3 回以上実行し、中央値を比較してください。上限を 500、1,000、2,000、5,011、10,000 と変えるときは、その都度 3 つの文に同じ値を指定します。

結果を見るには `EXPLAIN FULL` を外し、SELECT の末尾に `ORDER BY K` を追加します。次の表は 1 から N までを漏れなく 1 回ずつ格納した場合の結果です。

| 関数 | K 番目の行 | K = N = 5,011 |
|---|---|---:|
| `LAG(K, 1)` | 先頭は NULL、以降は K − 1 | 5,010 |
| `SUM(K)` | K × (K + 1) ÷ 2 | 12,557,566 |
| `COUNT(*)` | N | 5,011 |

比較を終えてから実習データを削除してください。

```sql
DROP TABLE WIN4718;
```

### SPLICE JOIN の範囲探索と直前の観測 {#splice-plan}

[キーの比較回数を減らす処理](#splice-cost)と入力時間範囲を絞る処理は別の最適化です。2 つのテーブルを単一列の等価条件で直接結合し、`WHERE` で `=` または `IN` を使って対象キーを指定し、両側の時刻範囲にそれぞれ上限と下限を指定すると、範囲探索を利用できます。

初期状態を決めるために、キーごとに開始直前の観測時刻の候補もすべて読みます。同時刻の行は TIE で代表を決めるために必要です。これらは初期状態として使い、独立したイベントとしては出力しません。

`EXPLAIN` の `SPLICE JOIN (BOUNDED INPUT, PREDECESSOR)` は入力範囲の制限を示します。実際のインデックス利用は下位の `KEY RANGE` と `INDEX SCAN` で確認します。`EXPLAIN FULL` は実際に照会を実行します。TAG では `SM_CURSOR_READ_FETCH`、LOG では `SM_CURSOR_READ` も確認します。[フィルターの位置](/ja/dbms/query/joins/splice/#splice-range)

### 補間結合の実行計画を比較する {#compare-interpolation-plans}

両側が派生入力のクエリでは、`EXPLAIN` に同じ `TIME JOIN`、`INLINE VIEW`、`FULL SCAN` が表示されても候補の比較コストが異なる場合があります。計画の処理名だけでは `ON` の評価回数はわかりません。

入力行数とキーの分布を確認し、時刻が完全一致する場合と実際に補間する場合を分けて比較します。同じクロック設定で結果の件数と値を確認し、全行の受信を含む実行時間とメモリ使用量を繰り返し測定します。

### TAG テーブルの補間 {#tag-interpolate-plan}

[基本実習](/ja/dbms/query/joins/interpolate/#endpoint-range)で `EXPLAIN FULL` を使って右側の TAG テーブルの時刻インデックス探索を確認します。実際に SQL を実行するため、最初は小さな入力を使います。

| 実行計画 | 確認内容 |
|---|---|
| `PROBES` | インデックスの探索回数 |
| `RHS_ROWS` | 探索で読んだ右入力の行数 |
| `RANGE` | 最初の 3 回の探索範囲。単位はエポックからのナノ秒 |
| `OMITTED_RANGES` | 表示を省略した範囲数 |
| `STMT_PEAK_BYTES_AT_PROBE` | 探索時点までの文の最大メモリ使用量（バイト） |

[TAG 補間の実習ファイル](/assets/dbms/ja/9.0/time-series-sql/tag-interpolate/samples.zip) · [08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql)

DB サーバーの空のディレクトリ `/srv/dfq/tag-interpolate` に ZIP を展開し、専用の実習用データベースで `08-performance.sql` を実行します。タグ A と B を 1 秒ごとに交互に入力します。全 20,000 行のうち、A は奇数秒にだけ 10,000 行あります。基準時刻はエポックから 10,000 秒後です。

| 条件 | RHS_ROWS | LAT |
|---|---:|---:|
| `NEAREST … TOLERANCE 30s` | 30 | 9999 |
| `INTERPOLATE … MAX GAP 30s` | 30 | 10000 |
| `INTERPOLATE … MAX GAP 5s` | 6 | 10000 |

このデータでは、基準時刻の前後 5 秒以内に A の観測がそれぞれ 3 件あります。どちらの補間でも 9,999 秒と 10,001 秒の値を使います。表の読み取り行数はこの入力と実行計画で観測した値です。

`ERR-00132` が出たら基準行数、等価結合キー、時間インデックスの利用を確認します。片側に候補がなければ探索が広がる場合があります。`MAX_QPX_MEM` を変更する前に[両側の観測を残す時間条件](/ja/dbms/query/joins/interpolate/#prefilter)を検討します。

## CTE {#cte}

CTE は複雑なクエリを読みやすくしますが、自動的に性能を改善するわけではありません。同じ CTE の再評価、 CTE 内へのフィルター適用、大きな中間結果の生成を実行計画で確認します。DBMS 9.0 の Standard Edition は非再帰 CTE と WITH RECURSIVE をサポートします。

構文と例は [CTE](/ja/dbms/sql/syntax/cte-syntax/)を参照してください。

<a id="performance-operators-tuning"></a>

## 検索演算子 {#search-operators}

| 条件 | 確認事項 |
|------|------|
| 等価・範囲比較 | 列の型とインデックスタイプが適合するか |
| `LIKE 'prefix%'` | 前方一致検索と文字列インデックスを利用するか |
| leading wildcard | 全体スキャンのコストを許容できるか |
| `SEARCH`, `ESEARCH` | KEYWORD インデックスと構文が適合するか |
| `REGEXP` | 時間条件や他のインデックス条件で先に候補行を絞ったか |
| JSON パス | テーブルタイプと JSON インデックスの対応を確認したか |
| IP 範囲 | IPV4・IPV6 型とインデックスの対応を確認したか |

条件の正確な意味とインデックス利用条件は [SEARCH・ESEARCH・REGEXP](/ja/dbms/sql/syntax/search-esearch-regexp-syntax/)と [JSON 演算子](/ja/dbms/sql/functions/operators-json/)を参照してください。

<a id="performance-window-functions-considerations-pivot"></a>

<a id="window-functions-and-pivot-ref"></a>

## ウィンドウ関数と PIVOT {#window-functions-and-pivot}

ウィンドウのパーティションキーやソートキーが長いと、ソート時間とメモリ使用量が増える場合があります。まず時刻と業務上のキーで入力を絞り、同じウィンドウを繰り返し計算していないか確認します。PIVOT では出力するカテゴリ数を制限し、想定外のカテゴリの扱いも決めておきます。

構文は[ウィンドウ関数](/ja/dbms/sql/syntax/window-function-over-syntax/)と [PIVOT](/ja/dbms/sql/syntax/pivot-syntax/) を参照してください。

### 集計目的に合わせてフレームを選ぶ {#window-frame-cost}

Machbase 9.0 Standard Edition はパーティション全体の `COUNT(*)` と `COUNT(expr)` を各パーティションで一度計算し、結果を再利用します。総件数を表示するときはウィンドウ内の整列を省き、表示順を SELECT 末尾の `ORDER BY` で指定します。

先頭から現在行までの数値型の `SUM` は新しい値だけを加算します。移動合計は出力行ごとにフレームを再走査するので、必要な幅を指定します。

| フレーム | 現在行を含む最大行数 |
|---|---:|
| `ROWS CURRENT ROW` | 1 |
| `ROWS 9 PRECEDING` | 10 |
| `ROWS 99 PRECEDING` | 100 |
| `ROWS 999 PRECEDING` | 1,000 |

`WHERE` で入力を絞ると件数や累積和も変わります。先に[集計範囲と表示範囲](/ja/dbms/query/rows/#filter-scope)を確認します。行の保持とソートには別途メモリが必要です。

[全体件数と累積和](/ja/dbms/sql/syntax/window-function-over-syntax/#window-aggregate) · [ウィンドウ関数の処理時間を確認する](#window-timing)

### 同じウィンドウ呼び出しを繰り返す場合 {#window-reuse}

Machbase 9.0 Standard Edition は通常の SELECT 式で同じ単純な `LAG` または `LEAD` が連続する場合に直前の結果を再利用できます。入力列、整数リテラルのオフセット、分割キー、整列キー、方向、NULL の順序がすべて一致する必要があります。

複雑な引数、動的なオフセット、間に別のウィンドウがある場合、ROWS や出典追跡では同じ再利用を想定しないでください。[変化量と絶対値の例](/ja/dbms/sql/syntax/window-function-over-syntax/#window-expressions)で両方式の値と NULL の位置を比べてから[処理時間](#window-timing)を確認します。

### 長い TEXT キーのメモリ使用量 {#text-window-memory}

長い TEXT キーは同じ値が繰り返されても行ごとに保持します。パーティションが少なくても、行数やキー長が増えると `MAX_QPX_MEM` を超えることがあります。

たとえば、40,001 バイトのキーを 2,048 行分保持すると、キーだけで約 78.1 MiB を使います。2 つのトピックを繰り返すだけでも同じ容量が必要です。さらに、実際のクエリはソートや結果の処理にもメモリを使います。

1. 比較に必要な直前の行も含め、時刻と装置の範囲を決めます。
2. 長いトピックが繰り返される場合は一対一に対応する数値 ID を使います。接頭辞だけにするとパーティションが混ざることがあります。
3. 同一データで変更前後の行数、直前の値、実行時間、サーバーのメモリ使用量を比較します。

[TEXT でパーティションを分ける](/ja/dbms/sql/syntax/window-function-over-syntax/#text-partition)

## 変更前後のチェックリスト {#before-and-after-checklist}

- 結果行数と NULL 分布が同じか。
- 同じ時間範囲とタイムゾーンを使っているか。
- キャッシュが温まる前と後の検索を分けて測定したか
- 単独実行だけでなく同時クエリでも比較したか。
- 入力スループットやメモリへの副作用がないか。
- ロールバック用の DDL・設定値と基準測定値を記録したか。

<a id="related-sql-documentation-ref"></a>

## 関連 SQL 文書 {#related-sql-documentation}

| トピック | 詳細文書 |
|---|---|
| SELECT・時間条件 | [SELECT 構文](/ja/dbms/sql/syntax/select-syntax/) |
| VIEW・CTE・集合演算 | [SQL 構文リファレンス](/ja/dbms/sql/syntax/) |
| ヒント | [SELECT ヒント](/ja/dbms/sql/syntax/select-hint-syntax/) |
| 関数・集計 | [関数リファレンス](/ja/dbms/sql/functions/) |

## TRANSACTION インデックスの順序と LIMIT {#transaction-index-order-and-limit}

Linux Standard Edition では、単一 TRANSACTION テーブルの等価条件と整列キーが複合 B-tree の順序に合うと、インデックス順で読めます。最終条件を通過した行が LIMIT に達したら終了し、全体ソートと不要な候補読込を減らします。次は専用の実習 DB で実行してください。同名オブジェクトがあれば別名にします。

次の例は実習専用のデータベースで実行します。同名のオブジェクトがある場合は、先に例で使う名前を変更してください。

```sql
CREATE TRANSACTION TABLE SORT_SAMPLE(
 ID VARCHAR(40) PRIMARY KEY,KIND VARCHAR(16),WS VARCHAR(40),BODY TEXT
);
CREATE INDEX I_SORT_SAMPLE ON SORT_SAMPLE(KIND,WS,ID) INDEX_TYPE BTREE;
INSERT INTO SORT_SAMPLE VALUES('0003','job','w1','三番目');
INSERT INTO SORT_SAMPLE VALUES('0001','job','w1','一番目');
INSERT INTO SORT_SAMPLE VALUES('0002','job','w1','二番目');
EXPLAIN SELECT ID,LENGTH(BODY) FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' AND ID>'0002' ORDER BY ID LIMIT 2;
```

最初の検索は 0001 と 0002 を返し、最後のキーの次から取得する検索は 0003 を返します。インデックスは等価条件の KIND と WS を先頭に置き、その後にソートキー ID を配置しています。結果を確認したら、自分で作成したテーブルだけを `DROP TABLE SORT_SAMPLE` で削除します。

### 適用条件と実行計画 {#applicable-conditions-and-the-execution-plan}

- 単一テーブルの符号付き整数列や VARCHAR 列を直接ソートし、すべてのキーの向きを ASC または DESC にそろえます。
- JOIN、集計、ウィンドウ、ROWNUM/SERIESNUM、サブクエリ、式によるソート、昇順と降順の混在には従来の実行経路を使います。
- SELECT の LENGTH、CAST、定数と、整列キーそのものに適用する式は区別してください。
- 実行計画で `ORDERED INDEX`、方向とキー、`FILTER=QP_FINAL`、`EARLY_STOP=QP_LIMIT` を確認します。残りの条件で除外する行があれば、返す行数より多くの候補を読みます。

OFFSET が大きいと、手前の行をすべて通過する必要があります。たとえば OFFSET 4000 と LIMIT 200 では 4,200 行を通過します。ページを順に読む場合は前ページの最後のキーより後を指定すると有利なことがあります。この例では一意の ID を使います。ソートキーが重複する場合は、一意キーも含めてソートし、前ページの最後のキーの組み合わせに合わせて条件を指定すると、行の抜けや重複を防げます。

VARCHAR のソート補助情報により、インデックス容量、書き込み負荷、構築コストが増えます。実際のクエリで、結果、実行計画、全行の取得が終わるまでの時間を比較します。この最適化はベクトルの ANN 検索を行うものではありません。

## 再帰 CTE の実行計画 {#the-execution-plan-of-a-recursive-cte}

{{< dbms_since "v9.0.0" >}}

`EXPLAIN` は実行前の計画を表示し、`EXPLAIN FULL` はクエリを実際に実行します。関係が大規模な場合、FULL にもクエリ本体と同じだけのリソースが必要です。

| 表示 | 意味 |
|---|---|
| RECURSIVE CTE WORK | 再帰項が読み取る直前の反復の作業集合 |
| RECURSIVE CTE RESULT | 後続のクエリが読み取る累積結果 |
| ITERATIONS / ROWS / DUPLICATES | 実行後の反復、行、重複の統計 |

実行前の統計には 0 が表示される場合があります。`UNION ALL` は累積時に重複を除去しないため `DUPLICATES=0` と表示され、結果に重複行が残ることがあります。1 つの文で同じ再帰 CTE を複数回参照すると累積結果を共有します。通常の非再帰 CTE は複数回評価されることがあります。

深さ、経路の幅、読み取り一貫性、メモリの制約は[再帰クエリの運用と実行計画](/ja/dbms/ai-search/operations/)で確認してください。

### 階層の探索結果で TAG を照会する {#read-tag-data-for-a-hierarchy}

ダッシュボードでは起点と期間をバインドし、探索に必要な列だけを残します。同じセンサーに複数の経路がある場合、測定値を一度だけ数えるには `IN`、経路別には `JOIN` を使います。センサー名は大文字小文字と書式をそろえて直接比較し、測定時刻の範囲を指定します。

実行計画に `VOLATILE FULL SCAN` があっても、センサーの登録情報だけを読む処理の場合があります。測定値の探索範囲は `KEYVALUE INDEX SCAN` の下の `KEY RANGE` で名前と時刻の条件を確認します。再帰結果はメモリに保持されるため、循環する経路と深さを制限してください。`MAX_QPX_MEM` や `QUERY_TIMEOUT` を超えた場合や実行をキャンセルした場合は、エラーで終了します。

[建物別のセンサー集計実習](/ja/dbms/tables/tag/patterns-scenarios/#building-sensors)

## DFQ ファイル照会の処理量 {#the-cost-of-a-dfq-file-query}

{{< dbms_since "v9.0.0" >}}

READ では、準備時の列推論、入力元のオープンと変換、SQL 処理、全結果の受信にかかる時間を別々に測定します。`LIMIT` が小さくても、スキーマ全体の推論や TEXT のソートに時間がかかる場合があります。メモリの割り当てによっては、一部のソートや集計で一時ディスク領域を使います。一時領域を使う条件はデコーダーによって異なります。EXPLAIN FULL は実際にクエリを実行します。[DFQ の運用](/ja/dbms/files/read/operations/)を参照してください。

### MCAP メッセージを数える場合 {#counting-mcap-messages}

- 件数だけが必要なら [COUNT(*) 単独](/ja/dbms/files/read/formats/mcap/#count-messages)で集計します。不要な ROS 2 `uint8[]` の TEXT 変換を省ける場合があります。
- `COUNT(data)` は NULL を除き、`decode=none` は本文の解釈を無効にします。集計対象と[エラー検出範囲](/ja/dbms/files/read/troubleshooting/#mcap-decode-errors)を揃えて比較します。
- 同じファイルと SQL で複数回実行し、中央値を比較します。[EXPLAIN FULL](/ja/dbms/files/read/operations/#source-bytes) は別に実行します。入力量が同じでも結果を作る処理で実行時間は変わります。

## ページ境界 {#page-boundaries}

{{< dbms_since "v9.0.0" >}}

OFFSET で飛ばす行数と FETCH で読む行数を区別してください。測定時刻が重複する場合は一意キーをソート順に追加します。たとえば、2 台のセンサーが同時に測定した場合、時刻だけでは最初のページの最終行が決まりません。同時刻の行をすべて区別できるキーを決めてから、ページごとの件数と ID の重複の有無を照合します。

[SELECT 構文](/ja/dbms/sql/syntax/select-syntax/) · [前後のページを続けて読む](#transaction-index-order-and-limit)
