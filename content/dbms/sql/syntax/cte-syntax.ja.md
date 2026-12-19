---
type: dbms
title: WITH による共通テーブル式と再帰クエリ
weight: 20
toc: true
description: 複雑なクエリを段階に分け、設備の階層をたどった結果と TAG の測定値を結合します。
aliases:
  - /dbms/reference/sql/syntax/cte-syntax/
  - /dbms-9.0/reference/sql/syntax/cte-syntax/
---

{{< dbms_since "v8.7.0" >}}

共通テーブル式（Common Table Expression、CTE）は、1 つの SQL 文の中で `SELECT` の結果に名前を付けて使う仕組みです。複雑なインラインビューを段階に分けたり、集計結果を別のテーブルと結合したりするときに使います。

Standard Edition は 8.7.0 から通常の CTE に、9.0 から[再帰 CTE](#recursive-cte)に対応しています。CTE 名はその SQL 文の中だけで有効です。他の文でも定義を再利用するには[VIEW](/ja/dbms/sql/syntax/view-syntax/)に保存します。

| 目的 | 組み立てる順序 |
|---|---|
| 直近 30 分の平均が 80 以上の装置を探す | [測定行の選択 → 装置ごとの平均 → 結果の絞り込み](#chain-multiple-ctes) |
| 検索した装置別の合計を別のテーブルに挿入する | `INSERT INTO` → `WITH` → 最終 `SELECT` |
| 建物配下のセンサーの測定値を探す | [TRANSACTION の階層探索 → タグ一覧 → TAG と結合](#recursive-cte) |

## サポート範囲 {#support-scope}

以下は再帰 CTE の項目を除き、非再帰 CTE の範囲です。


| 機能 | サポート | 説明 |
|---|:---:|---|
| 単一の非再帰 CTE | O | CTE 本文と主クエリは `SELECT` です。|
| 複数の CTE | O | カンマで区切り、後の CTE から前の CTE を参照できます。|
| 明示的な結果列名 | O | CTE 名の後に結果列リストを指定します。|
| 入れ子の CTE | O | 外側の CTE は下位の `SELECT` から参照できます。|
| `INSERT SELECT` | O | `INSERT INTO ... WITH ... SELECT` の順で記述します。|
| VIEW 定義 | O | `CREATE VIEW ... AS WITH ... SELECT` を使用します。|
| プリペアドステートメント | O | CTE 本文とメインの `SELECT` で `?` または `:name` を使えます。|
| EXPLAIN | O | `EXPLAIN`、`EXPLAIN FULL`、`EXPLAIN TRACE` に対応します。|
| `UNION ALL`, PIVOT | O | 既存の `SELECT` のサポート範囲と制約に従います。|
| テーブルタイプ | O | LOG、TAG、LOOKUP、VOLATILE、TRANSACTION を参照できます。|
| 再帰 CTE | O | 9.0 Standard で TRANSACTION の階層を探索し、結果を TAG などと結合 |
| 実体化の制御 | X | `MATERIALIZED`、`NOT MATERIALIZED` は非対応です。|
| データ変更 CTE | X | CTE 本文に DML や DDL は使用できません。|

CTE 本文では JOIN、集約関数、`GROUP BY`、`HAVING`、`ORDER BY`、`LIMIT`、`UNION ALL`、PIVOT を既存の `SELECT` 規則に従って使用できます。LOG テーブルの `DURATION`、`SERIES BY`、ウィンドウ関数、
TAG テーブルの ROLLUP も既存の規則に従います。

名前付きパラメーターの命名規則と SDK 別のバインド方法は、[Named Bind Parameter 構文](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

## 基本構文 {#basic-syntax}

{{< sql_syntax name="with" >}}

{{< sql_syntax name="cte" >}}

### SELECT {#select}

```text
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

### INSERT SELECT {#insert-select}

```text
INSERT INTO target_table [(target_column [, ...])]
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

`INSERT SELECT` では、対象テーブルと対象列リストの後に `WITH` 句を記述します。他の DBMS の文頭に置く `WITH ... INSERT INTO ...` 形式はサポートしません。

### VIEW {#view}

```text
CREATE [OR REPLACE] VIEW view_name AS
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

### EXPLAIN {#explain}

```text
EXPLAIN [FULL | TRACE]
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

## 基本的な使用方法 {#basic-usage}

実テーブルを使う以下の例では、現在のユーザーが次の 3 つのテーブルを所有しているものとします。`NOW - 30m` のように現在時刻から絞った結果が 0 行なら、その期間に元の測定値があるか確認し、実習データの実際の時刻に合わせて範囲を変更してください。

| テーブル | タイプ | 使用列 |
|---|---|---|
| `sensor_data` | LOG | `name`, `device_id`, `time`, `value` |
| `device_info` | TRANSACTION | `device_id`, `device_name` |
| `device_summary` | LOG | `device_id`, `sample_count`, `avg_value` |

### クエリ結果に名前を付ける {#name-a-query-result}

```sql
WITH recent_data AS (
    SELECT name, time, value
    FROM sensor_data
    WHERE time >= NOW - 10m
)
SELECT name, time, value
FROM recent_data
ORDER BY time DESC;
```

最終出力の順序を保証するには、主 `SELECT` に `ORDER BY` を指定します。CTE 本文の `ORDER BY` だけでは外側の結果順序は保証されません。

### 集計結果の結合 {#join-aggregate-results}

```sql
WITH top_devices AS (
    SELECT device_id,
           AVG(value) AS avg_value
    FROM sensor_data
    WHERE time >= NOW - 1h
    GROUP BY device_id
    ORDER BY avg_value DESC
    LIMIT 10
)
SELECT d.device_id,
       d.device_name,
       t.avg_value
FROM device_info d
JOIN top_devices t
  ON d.device_id = t.device_id
ORDER BY t.avg_value DESC;
```

大量の時系列データを先に集計し、結果件数を制限してから参照データと結合する場合に使用できます。

### 複数の CTE の連結 {#chain-multiple-ctes}

同じ装置から直近 30 分に 70 と 90 が届いたとき、平均は 80 です。入力行を期間で絞り、平均を求めてから外側で `avg_value >= 80` を判定すれば、この装置は結果に残ります。入力時点で `value >= 80` と絞ると 90 だけが残り、平均値が変わります。

```sql
WITH recent_data AS (
    SELECT device_id, value
    FROM sensor_data
    WHERE time >= NOW - 30m
),
device_avg AS (
    SELECT device_id, AVG(value) AS avg_value
    FROM recent_data
    GROUP BY device_id
)
SELECT device_id, avg_value
FROM device_avg
WHERE avg_value >= 80;
```

`device_avg` は先に宣言した `recent_data` を参照できます。前の CTE から後の CTE を参照する前方参照は非対応です。

### 結果列名の指定 {#specify-result-column-names}

```sql
WITH device_stat (id, sample_count, average_value) AS (
    SELECT device_id, COUNT(*), AVG(value)
    FROM sensor_data
    GROUP BY device_id
)
SELECT id, sample_count, average_value
FROM device_stat;
```

明示した列数は CTE 本文の結果列数と一致する必要があり、列名の重複は許可しません。列リストを省略すると、`SELECT` の別名とインラインビューの列命名規則に従います。

## 使用できる SQL の文脈 {#supported-sql-contexts}

### 下位 SELECT {#nested-select}

```sql
WITH active_devices AS (
    SELECT device_id
    FROM sensor_data
    WHERE time >= NOW - 1m
)
SELECT d.device_id, d.device_name
FROM device_info d
WHERE d.device_id IN (
    SELECT device_id
    FROM active_devices
);
```

外側の `SELECT` で宣言した CTE は、スカラーサブクエリ、`IN (subquery)`、インラインビューなどの下位 `SELECT` から参照できます。JOIN `ON` 条件のスカラーサブクエリや `IN (subquery)` など、既存の `SELECT` の制約は CTE を使用しても変わりません。

### INSERT SELECT {#insert-select-1}

```sql
INSERT INTO device_summary
WITH hourly_summary AS (
    SELECT device_id,
           COUNT(*) AS sample_count,
           AVG(value) AS avg_value
    FROM sensor_data
    WHERE time >= NOW - 1h
    GROUP BY device_id
)
SELECT device_id, sample_count, avg_value
FROM hourly_summary;
```

CTE は結果行を生成し、実際の取り込み可否と重複キー処理は対象テーブルの既存の `INSERT SELECT` 規則に従います。
CTE を使用しても、対象テーブルの制約や原子性の範囲は変わりません。

### VIEW 定義 {#view-definitions}

```sql
CREATE VIEW active_device_summary AS
WITH recent_data AS (
    SELECT device_id, value
    FROM sensor_data
    WHERE time >= NOW - 10m
)
SELECT device_id,
       COUNT(*) AS sample_count,
       AVG(value) AS avg_value
FROM recent_data
GROUP BY device_id;
```

VIEW には CTE を含む `SELECT` 定義が保存され、参照時にその定義を再解釈します。
`CREATE OR REPLACE VIEW` でも同じ構文を使用できます。

VIEW 定義にバインドパラメーター（`?`）は使用できません。実行ごとに変わる条件は、VIEW を参照する `SELECT` に記述します。

### EXPLAIN {#explain-1}

```sql
EXPLAIN FULL
WITH recent_data AS (
    SELECT name, time, value
    FROM sensor_data
    WHERE time >= NOW - 5m
)
SELECT *
FROM recent_data
WHERE name = 'sensor-01';
```

`EXPLAIN`、`EXPLAIN FULL`、`EXPLAIN TRACE` で、CTE 展開後に実際のテーブルへ適用されるスキャン、フィルター、JOIN 計画を確認します。

### プリペアドステートメント {#prepared-statement}

CTE 本文と主 `SELECT` でバインドパラメーター（`?`）を使用できます。

```sql
WITH selected_data AS (
    SELECT device_id, time, value
    FROM sensor_data
    WHERE device_id = ?
)
SELECT device_id, time, value
FROM selected_data
WHERE value >= ?;
```

参照しない CTE のバインドパラメーターも文のパラメーターとして登録されるため、値をバインドしてください。同じ CTE を複数回参照しても、元の CTE 本文のパラメーター数が参照回数分に増えることはありません。

## 名前と有効範囲 {#names-and-scope}

複数の INNER JOIN に CTE を使う場合、結合条件には CTE の出力列を使います。CTE 内のテーブル別名は外側の SELECT から参照できません。
[複数の INNER JOIN で前のテーブルを参照する](/ja/dbms/sql/syntax/select-syntax/#multi-inner-join)

### 宣言順序 {#declaration-order}

後の CTE は前の CTE を参照できます。非再帰 CTE の前方参照、自己参照、CTE 間の相互参照はサポートしません。

### 実テーブルと名前が同じ場合 {#names-shared-with-real-tables}

修飾のない名前が CTE と実際の TABLE または VIEW の両方に存在する場合、現在の有効範囲の CTE を優先します。

```sql
WITH device_info AS (
    SELECT device_id
    FROM sensor_data
)
SELECT *
FROM device_info;
```

実テーブルを選択するには、`user_name.device_info` のように所有者を明示します。所有者で修飾した名前は、CTE ではなく実際の TABLE または VIEW を検索します。

### 入れ子の範囲 {#nested-scope}

外側の CTE は内側の `SELECT` から参照できます。内側の `SELECT` に宣言した CTE は外側から参照できません。内側の CTE と外側の CTE が同名の場合は、内側を優先します。

<a id="execution-and-performance-of-nonrecursive-ctes-ref"></a>

## 非再帰 CTE の実行特性と性能 {#execution-and-performance-of-nonrecursive-ctes}

Machbase は非再帰 CTE の参照を従来のインラインビューの形に展開して実行計画を作成します。結果が一時テーブルに実体化されることや、評価が 1 回だけで済むことは保証されません。

同じ非再帰 CTE を複数回参照すると、参照ごとに計画・実行される場合があります。再帰 CTE では各参照が同じ累積結果を独立して読み取ります。

```sql
WITH recent_data AS (
    SELECT device_id, time, value
    FROM sensor_data
    WHERE time >= NOW - 1d
)
SELECT a.device_id, a.value, b.value
FROM recent_data a
JOIN recent_data b
  ON a.device_id = b.device_id
 AND a.time = b.time;
```

性能管理には次の基準を適用してください。

- 大きなテーブルを読み取る CTE の繰り返し参照は避けてください。
- 時刻、TAG 名、キー条件など選択性を高める条件を、CTE 本文でできるだけ早く適用します。
- フィルターのプッシュダウンや CTE 結果の自動再利用を前提に性能を予測しません。
- 繰り返し参照が必要な場合は、クエリの分割や実際に保存するオブジェクトの使用を検討します。
- `EXPLAIN` で各参照の実際の実行計画を確認します。

`MATERIALIZED` と `NOT MATERIALIZED` は非対応のため、ユーザーが CTE の評価方式を強制することはできません。

### CTE の展開上限 {#cte-expansion-limit}

1 つの SQL 文で CTE を展開して生成される `SELECT` 単位は最大 1,024 個です。これは宣言可能な CTE 名の数ではなく、複数参照や連鎖参照をすべて展開した後の `SELECT` 単位の合計です。

上限を超えると次のエラーになります。

```text
CTE expansion limit exceeded
```

エラーが発生したら、繰り返し参照の連鎖を減らすか、中間結果を別のテーブルまたは VIEW に分離してください。

<a id="restrictions-on-nonrecursive-ctes-ref"></a>

## 非再帰 CTE の制限 {#restrictions-on-nonrecursive-ctes}

次の機能には対応していません。

- `RECURSIVE` を省略した自己参照と CTE 間の相互再帰
- 前方参照
- `MATERIALIZED`, `NOT MATERIALIZED`
- 再帰 CTE 構文の `SEARCH DEPTH FIRST`、`SEARCH BREADTH FIRST`、`CYCLE`
- 文頭の `WITH ... INSERT`、`WITH ... UPDATE`、`WITH ... DELETE`、`WITH ... MERGE`
- CTE 本文の INSERT、UPDATE、DELETE、MERGE、DDL
- `UNION`, `INTERSECT`, `EXCEPT`
- CTE 本文の `FREQUENCY`
- ユーザー定義の `CREATE ROLLUP ... AS (...)` クエリの CTE

{{< dbms_version_status "changed" "v9.0.0" >}}

8.7 系で制限されていた `FROM` のないリテラル SELECT の `UNION ALL` も、9.0 では CTE 本体に使えます。以下では入力テーブルなしで 2 行を生成し、その合計を求めます。結果は 3 です。

```sql
WITH items AS (
    SELECT 1 AS n UNION ALL SELECT 2 AS n
)
SELECT SUM(n) AS total FROM items;
```

CTE はテーブルタイプ別の DML 機能を拡張しません。LOG、TAG、LOOKUP、VOLATILE、TRANSACTION の参照と取り込みは、それぞれの既存規則に従います。

## エラーの確認 {#diagnose-errors}

| 状況 | 確認内容 |
|---|---|
| CTE 名の重複 | 同じ `WITH` 句の中で各名前を一度だけ宣言しているか確認します。|
| 列数の不一致 | 明示した CTE 列数と `SELECT` 結果列数をそろえます。|
| 列名の重複 | 明示的な列リストから重複名を削除します。|
| 前方参照 | 参照先の CTE を先に宣言します。|
| 自己参照 | `WITH RECURSIVE` と再帰の対応条件を確認します。|
| テーブルが見つからない | 修飾名が CTE ではなく実際の TABLE/VIEW を検索しているか確認します。|
| 展開上限の超過 | 繰り返し参照の連鎖を減らすか、中間結果を別オブジェクトへ分離します。|
| VIEW のバインドエラー | VIEW 定義と CTE から `?` を削除し、参照時の条件へ移します。|
| 構文エラー | 対応範囲外の再帰、実体化、文頭の `WITH ... DML` 構文を使用していないか確認します。|

## 他の DBMS からの移行 {#migrate-from-another-dbms}

| 移行元 DBMS の機能 | Machbase での対応 |
|---|---|
| 他の DBMS での `WITH RECURSIVE` | 以下の再帰 CTE の範囲に合わせます。|
| `MATERIALIZED` | キーワードを取り除いてください。評価が 1 回だけとは限りません。|
| `NOT MATERIALIZED` | キーワードを削除し、`EXPLAIN` で実際の計画を確認します。|
| Oracle の再帰的な副問い合わせファクタリング | `WITH RECURSIVE` に変更し、初期項と直接の自己参照を 1 つ持つ再帰項で構成します。`SEARCH` と `CYCLE` は深さと経路を使う条件に置き換えます。|
| SQL Server の `WITH ... UPDATE/DELETE/MERGE` | CTE と DML を分離し、テーブル別の DML 規則を適用します。|
| 再帰 CTE の `SEARCH` または `CYCLE` | 経路と循環検出はアプリケーションや保存列で処理します。|

## 関連ドキュメント {#related-documentation}

- [SELECT syntax](/ja/dbms/sql/syntax/select-syntax/)
- [DML syntax](/ja/dbms/sql/syntax/dml-syntax/)
- [VIEW syntax](/ja/dbms/sql/syntax/view-syntax/)
- [集合演算子](/ja/dbms/sql/syntax/set-operator-syntax/)
- [PIVOT syntax](/ja/dbms/sql/syntax/pivot-syntax/)
- [ウィンドウ関数と OVER](/ja/dbms/sql/syntax/window-function-over-syntax/)
- [クエリ分析と EXPLAIN](/ja/dbms/operations/tuning/performance-query-tuning/)

## 再帰 CTE {#recursive-cte}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition で初期項と再帰項が読み取れるのは TRANSACTION テーブルだけです。後続の非再帰 CTE または最終 SELECT では、探索結果を TAG、LOG、LOOKUP、VOLATILE テーブルと結合できます。

- **初期項**で開始行を選びます。テーブルを使わない定数 SELECT も使用できます。
- **再帰項**は FROM で自分自身を直接 1 回参照します。循環の可能性がある場合は深さや経路で探索を制限します。
- **結果の照会**には通常の SELECT の規則が適用されます。後続の CTE や最後の SELECT のサブクエリでも
  TAG DATA と METADATA を参照できます。VIEW、READ、システムテーブル、時系列結合にはそれぞれの権限と入力条件が適用されます。

通常の CTE、VIEW、サブクエリ経由でも初期項と再帰項の制限は変わりません。
[ERR-02392](/ja/dbms/reference/error-codes/#recursive-input) が発生したら、先に階層のキーを求め、探索後に測定値を結合します。

[建物別のセンサー集計実習](/ja/dbms/tables/tag/patterns-scenarios/#building-sensors)

`WITH RECURSIVE` を付けても自己参照がなければ通常の非再帰 CTE です。キーワードだけで入力を TRANSACTION へ制限することはなく、LOOKUP の非自己参照定義などにも使えます。複数定義も、それぞれが実際に再帰するかで条件を適用します。

```sql
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG)
 UNION ALL SELECT N+1 FROM R WHERE N<5
) SELECT N FROM R ORDER BY N;
```

初期項は 1 を生成し、再帰項は直前の値が 5 より小さいときだけ 1 を足します。結果は `1, 2, 3, 4, 5` の 5 行です。最後の値が 5 になると次の入力がなくなり、探索が終了します。

`UNION` が重複を取り除くのは、累積結果にすべての列が一致する行がある場合だけです。同じ設備でも深さを結果列に含めると、深さが異なれば新しい行として扱われることがあります。循環し得る階層では深さや経路の条件を指定してください。`UNION ALL` は重複行も残します。


| 項目 | 範囲 |
|---|---|
| 再帰構造 | 初期項と、自身を直接 1 回参照する再帰項を UNION または UNION ALL で連結 |
| 混合 CTE | 同じ WITH RECURSIVE に非再帰・再帰定義を併記可能 |
| 複数回の参照 | 同じ再帰 CTE の累積結果を独立して読み取る |
| 整数 | 反復中の縮小を避け LONG/ULONG へ昇格。ID 参照も同型に合わせる |
| DECIMAL | 初期項の精度と小数点以下の桁数を維持し、再帰側の値も同じ型に CAST |
| 文字列の経路 | 初期項と再帰項に十分な VARCHAR 幅を指定。長い経路は処理コストや切り詰めの有無を確認 |
| UNION 重複除去 | 整数、実数、DECIMAL、DATETIME、VARCHAR、BINARY、IP |
| UNION の除外型 | TEXT/CLOB/BLOB/JSON/ARRAY/VECTOR は明示エラー |
| UNION ALL の結果列 | 累積した重複行は保持。元のクエリの型制約が適用されるため、大きな値や NULL は実際の結果で確認 |

相互再帰と外側の行を参照する再帰定義には対応していません。再帰項には集約、ウィンドウ関数、並べ替え、LIMIT、サブクエリを入れられません。`SEARCH`、`CYCLE`、`MAXRECURSION` と Cluster Edition での再帰実行も未対応です。最終 SELECT では集約、並べ替え、代表経路を選ぶための `NOT EXISTS` などが使えます。

実習ツールの深さ 0～4 はその例で指定した値です。SQL 実行時の反復回数や[CTE 展開の上限](#cte-expansion-limit)とは別です。

[再帰 SQL の実習](/ja/dbms/ai-search/recursive-sql/)

### 結果の再利用と読み取り時点 {#result-reuse-and-read-consistency}

再帰結果は文の実行中に最初に必要になった時点で作成され、各参照が独立して読み取ります。準備済み SQL の再実行時には新しく作成します。動的 PIVOT の列を調べる別の準備クエリとも共有しません。

自動コミットでは文中の最初の TRANSACTION スキャンで読み取り時点が決まります。明示的なトランザクションでは既存の読み取り時点と自身の変更を維持します。
TAG には独自の可視性規則があるため、再照会で階層は同じでも新しい測定値が見える場合があります。単一の SQL でも複数のストレージにまたがる単一時点のスナップショットは保証されません。

### 複数のテーブルを結合する {#joining-multiple-tables}

- `ERR-02132` が発生したら ON にスカラーサブクエリや `IN (SELECT ...)` がないか確認します。
  INNER JOIN のフィルターは WHERE に移し、LEFT JOIN の右側は非再帰 CTE で先に絞ります。
- `ERR-02101` が発生したら、TAG だけが他の 2 つの入力をつないでいないかを確認してください。3 つの入力でキーの意味が同じなら、INNER JOIN で最初に階層とセンサー一覧を結合し、次に TAG を結合します。
- 複数の最終 SELECT をまとめるには `UNION ALL` を使い、必要に応じて結果に `SELECT DISTINCT` を適用します。再帰定義内では `UNION` も使用できます。
