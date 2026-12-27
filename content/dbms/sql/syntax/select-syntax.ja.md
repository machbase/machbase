---
type: dbms
title: SELECT の句の組み合わせ
weight: 10
toc: true
description: 入力、行の絞り込み、時間範囲、集計、並べ替え、ページングを組み合わせ、ウィンドウ関数やサブクエリを使える位置を確認します。
aliases:
  - /dbms/reference/sql/syntax/select-syntax/
  - /dbms-9.0/reference/sql/syntax/select-syntax/
---

{{< dbms_since >}}

まずどの入力からどの行を読むかを決め、そのまま表示するか集計するかを選びます。同じ測定値でも条件を置く場所によって平均、直前値、表示行数が変わります。

| 求める結果 | 最初に使う句 | 参照先 |
|---|---|---|
| 指定範囲の測定値 | [WHERE](#where-clause) | LOG の到着時刻なら[DURATION](#duration) |
| 平均が 50 を超える装置の一覧 | [GROUP BY と HAVING](#group-by--having) | 平均で絞り込んでから並べ替え |
| センサーごとの最新測定 1 件 | [LATEST ON](/ja/dbms/sql/syntax/latest-on-syntax/) | 同一時刻の候補の選択規則 |
| 直前値からの変化量 | [LAG と OVER](/ja/dbms/sql/syntax/window-function-over-syntax/) | 計算結果で絞り込む場合は外側の SELECT を使用 |
| 装置名と測定値を 1 行に表示 | [JOIN](#join) | 測定データのない装置も残すかを決める |
| 同じ順序で次のページを取得 | [ORDER BY](#order-by) | [OFFSET と FETCH](#page90) |

データなしで確認できる[定数だけの SELECT](#select-without-from)や、[5 行を使った並べ替えの実習](#order90)から始められます。

## SELECT の完全な構文 {#complete-select-syntax}

{{< sql_syntax name="select" >}}

```text
query_stmt ::=
    [ with_clause ]
    select_stmt

select_stmt ::=
    'SELECT' [ hint_clause ] [ 'DISTINCT' | 'ALL' ] target_list
    [ 'FROM' table_reference_list ]
    [ 'WHERE' condition_expr ]
    [ 'DURATION' duration_expr ]
    [ 'LATEST ON' timestamp_column 'PARTITION BY' key_list [ tie_clause ] ]
    [ sample_clause ]
    [ 'GROUP BY' expr_list ]
    [ 'HAVING' condition_expr ]
    [ subsample_clause ]
    [ 'WITH PROVENANCE' [ 'AS' alias ] ]
    [ 'ORDER BY' sort_key [ ',' sort_key ]* ]
    [ 'SERIES BY' condition_expr ]
    [ page_clause ]

sort_key ::= expr [ 'ASC' | 'DESC' ] [ 'NULLS FIRST' | 'NULLS LAST' ]
page_clause ::= 'LIMIT' [ offset ',' ] row_count
              | 'LIMIT' ( row_count | 'ALL' ) [ 'OFFSET' offset ]
              | 'OFFSET' offset [ 'ROW' | 'ROWS' ] [ fetch_clause ]
              | fetch_clause [ 'OFFSET' offset [ 'ROW' | 'ROWS' ] ]
fetch_clause ::= 'FETCH' ( 'FIRST' | 'NEXT' ) [ row_count ] ( 'ROW' | 'ROWS' ) 'ONLY'

-- Set operator
select_stmt 'UNION ALL' select_stmt
```

上記は SQL を記述する順序です。組み合わせられる句はテーブルや集計の種類によって異なります。既定の設定では `DURATION` を `WHERE` の後、グループ化や並べ替えの前に書きます。互換モードを使う既存スクリプトは[DURATION の位置](#duration)を確認してください。

`with_clause` は Standard Edition で非再帰 CTE と再帰 CTE を宣言します。構文と制約は
[WITH / CTE 構文](/ja/dbms/sql/syntax/cte-syntax/)を参照してください。

Machbase 9.0 Standard Edition では初期項と再帰項が読み取れるのは TRANSACTION テーブルです。後続の非再帰 CTE や最後の SELECT では、探索結果を TAG、LOG、LOOKUP、VOLATILE テーブルと結合できます。

### 時系列照会句 {#time-series-query-clauses}

Standard Edition では、SAMPLE BY を LATEST の後、GROUP BY の前に記述します。
SUBSAMPLE は HAVING の後、WITH PROVENANCE は最終の ORDER BY の前に記述します。時系列 JOIN と入力の TIMESTAMP および WITH SOURCE は FROM の中で宣言します。各句の完全な BNF と引数の制約は、以下のリファレンスで確認します。

| 構文 | 構文リファレンス |
|---|---|
| 時間軸、時系列 JOIN、TIE | [TIMESTAMP と時系列 JOIN](/ja/dbms/sql/syntax/time-series-join-syntax/) |
| グループごとの最新行 | [LATEST ON](/ja/dbms/sql/syntax/latest-on-syntax/) |
| バケット、補完、タイムゾーン、期待キー | [SAMPLE BY / FILL](/ja/dbms/sql/syntax/sample-fill-syntax/) |
| 元の行の選択 | [SUBSAMPLE](/ja/dbms/sql/syntax/subsample-syntax/) |
| 集計ウィンドウフレーム | [OVER / ROWS](/ja/dbms/sql/syntax/window-function-over-syntax/#rows-bnf) |
| ソース宣言と根拠 JSON | [WITH SOURCE / WITH PROVENANCE](/ja/dbms/sql/syntax/source-provenance-syntax/) |

### 選択リスト（target_list） {#target-list-target-list}

`SELECT *` は全列、`SELECT name, value` は指定した列をその順に取得します。結合で 1 つのテーブルの全列だけを取得するには、その別名に `.*` を付けます。`SELECT DISTINCT name, value` では、名前が同じでも値が異なる 2 行は別の行として残ります。

Machbase 9.0 Standard Edition の通常の SELECT リストでは `value - LAG(value, 1) OVER (ORDER BY time)`
のように結果を直接計算できます。同じクエリの WHERE は計算前に入力を絞ります。計算結果を絞り込む場合や集計する場合は、別名を付けて外側の SELECT から参照します。

[SELECT の結果式でウィンドウ関数を使う](/ja/dbms/sql/syntax/window-function-over-syntax/#window-expressions) ·
[ウィンドウ関数を使用できる位置](/ja/dbms/sql/syntax/window-function-over-syntax/#window-expression-scope)

```text
target_list ::=
    '*'
  | target_expr ( ',' target_expr )*

target_expr ::=
    table_alias '.' '*'
  | column_name [ [ 'AS' ] alias ]
  | expr [ [ 'AS' ] alias ]
  | '(' subquery ')' [ [ 'AS' ] alias ]
```

### FROM 句 {#from-clause}

```text
table_reference_list ::=
    table_reference ( ',' table_reference )*

table_reference ::=
    table_name [ alias ]
  | '(' subquery ')' [ alias ]
  | table_name [ alias ] join_clause
  | view_name [ alias ]

join_clause ::=
    [ 'INNER' | 'LEFT' [ 'OUTER' ] | 'RIGHT' [ 'OUTER' ] ] 'JOIN' table_reference 'ON' condition_expr
  | 'CROSS JOIN' table_reference
  | time_series_join_clause
```

通常のテーブルやビューに加え、[ファイルを読み取る READ](/ja/dbms/sql/syntax/read-syntax/)と[検索関数](/ja/dbms/sql/syntax/search-syntax/)も `FROM` に指定できます。時間演算の入力では別名の後に `TIMESTAMP` と `WITH SOURCE` を宣言できます。time_series_join_clause の全構文は[時系列 JOIN](/ja/dbms/sql/syntax/time-series-join-syntax/)を参照してください。

---

## FROM 句のない SELECT {#select-without-from}

テーブルを参照せず、定数、算術式、単純な関数の結果を 1 行で返します。

```sql
SELECT 1;
SELECT 'alive';
SELECT 1 + 2;
SELECT ABS(-7);
SELECT SYSDATE;
```

---

### 条件による行数の確認 {#check-row-counts-with-predicates}

条件式、日時演算、並べ替え、ページングは Standard と Cluster で利用できます。次の EXISTS は Standard の例です。

{{< dbms_since "v9.0.0" >}}

FROM を省略すると 1 行から始まります。FALSE と NULL はその行を除外します。LIMIT 0 と OFFSET 1 でも結果は空になります。

```sql
SELECT 1 AS n;
SELECT 1 AS n WHERE TRUE;
SELECT 1 AS n WHERE FALSE;
SELECT 1 AS n WHERE NULL;
SELECT 1 AS n LIMIT 0;
SELECT 1 AS n OFFSET 1;
SELECT 1 AS n WHERE TRUE OFFSET 0 ROWS FETCH NEXT ROW ONLY;
```

入力行がなくてもグループなしの集約は 1 行を返します。最初のクエリで COUNT は 0、SUM は NULL です。結果行自体を除外するには HAVING または LIMIT を使います。

```sql
SELECT COUNT(*) AS n, SUM(1) AS s WHERE FALSE;
SELECT COUNT(*) AS n WHERE FALSE LIMIT 0;
SELECT COUNT(*) AS n HAVING COUNT(*) = 1;
SELECT 1 AS n HAVING FALSE;
```

スカラーサブクエリの結果が 0 行の場合、値は NULL です。2 番目のクエリは false と true を、最後の 2 つはそれぞれ 2 を返します。

```sql
SELECT (SELECT 2 WHERE TRUE) AS v,
       (SELECT 3 WHERE FALSE) AS n;
SELECT EXISTS(SELECT 1 WHERE FALSE) AS a,
       NOT EXISTS(SELECT 1 OFFSET 1) AS b;
SELECT 1 AS i WHERE FALSE UNION ALL SELECT 2 AS i;
SELECT 1 AS i UNION ALL SELECT 2 AS i OFFSET 1 ROWS;
```

## WHERE 句 {#where-clause}

ウィンドウ関数は同じ SELECT の `WHERE` を通過した行を対象に計算します。過去の行を含む累積和や全体件数を保つには、インラインビューで集計し、外側の SELECT
で表示する行を選びます。[集計範囲と表示範囲](/ja/dbms/query/rows/#filter-scope)

```text
condition_expr ::=
    expr comparison_op expr
  | expr [ 'NOT' ] 'BETWEEN' expr 'AND' expr
  | column_name [ 'NOT' ] 'IN' '(' ( value_list | subquery ) ')'
  | [ 'NOT' ] 'EXISTS' '(' subquery ')'
  | expr [ 'NOT' ] 'LIKE' pattern_literal
  | column_name 'RANGE' duration_spec
  | column_name [ 'NOT' ] 'SEARCH' string_literal
  | column_name 'ESEARCH' pattern_literal
  | column_name [ 'NOT' ] 'REGEXP' pattern_literal
  | expr 'IS' [ 'NOT' ] 'NULL'
  | condition_expr ( 'AND' | 'OR' ) condition_expr
  | 'NOT' condition_expr
  | '(' condition_expr ')'
  | '(' subquery ')'
```

### 主な WHERE 演算子 {#main-where-operators}

| 演算子 | 説明 |
|--------|------|
| `=`, `<>`, `<`, `<=`, `>`, `>=` | 比較演算子 |
| `BETWEEN value1 AND value2` | 両端の値を含む範囲条件 |
| `EXISTS (subquery)` | サブクエリが 1 行以上を返せば真 |
| `LIKE '%part%'` | 原文に部分文字列が含まれるか確認 |
| `IN (value_list)` | 値リスト条件 |
| `IN (subquery)` | サブクエリ IN |
| `RANGE n unit` | 現在時刻を基準とする時間範囲条件 |
| `SEARCH 'keyword'` | キーワードインデックスを使用するテキスト検索 |
| `ESEARCH 'pattern%'` | 拡張テキスト検索（%ワイルドカード） |
| `REGEXP 'pattern'` | 正規表現検索（インデックスを使用しない） |
| `IS NULL` / `IS NOT NULL` | NULL 条件 |

`sensor_log` の `value` は数値、`status` は文字列です。以下の `log_table.message` で `SEARCH` や `ESEARCH` を使うには[KEYWORD インデックス](/ja/dbms/sql/syntax/search-esearch-regexp-syntax/)が必要です。

```sql
-- BETWEEN
SELECT * FROM sensor_log WHERE value BETWEEN 10.0 AND 20.0;

-- IN
SELECT * FROM sensor_log WHERE status IN ('OK', 'WARN');

-- RANGE (現在時刻を基準とする直近1時間)
SELECT * FROM sensor_log WHERE _arrival_time RANGE 1 HOUR;

-- SEARCH (キーワードインデックスを使用)
SELECT * FROM log_table WHERE message SEARCH 'error';

-- ESEARCH (ワイルドカードパターン)
SELECT * FROM log_table WHERE message ESEARCH 'timeout%';

-- REGEXP (正規表現)
SELECT * FROM log_table WHERE message REGEXP 'error[0-9]+';
```

### IN・NOT IN の NULL と空集合 {#in-null}

`WHERE` は TRUE の行だけを残します。一致する値がなくてもリストに NULL があると結果は不明になります。

| 左辺 | 右辺 | IN | NOT IN |
|---|---|---|---|
| 1 | (1, NULL) | TRUE | FALSE |
| 2 | (1, NULL) | UNKNOWN | UNKNOWN |
| NULL | 0 行のサブクエリ | FALSE | TRUE |

除外リストの欠損を無視するには `ID NOT IN (SELECT ID FROM EXCLUDED WHERE ID IS NOT NULL)` を使います。左辺の NULL を残すかどうかは `IS NULL` で別に指定します。Cluster では[分散サブクエリの制限](/ja/dbms/sql/types/boolean/)があります。

---

## GROUP BY / HAVING {#group-by--having}

`WHERE` は集計に入る元の行を、`HAVING` は集計後のグループを絞り込みます。例えば 40 と 80 を送ったセンサーの平均は 60 です。以下のクエリは両方の値を集計します。`WHERE value > 50` に変更すると 80 だけが残ります。

```text
'GROUP BY' expr_list [ 'HAVING' condition_expr ]
```

```sql
SELECT name, AVG(value), MAX(value), COUNT(*)
  FROM sensor_log
 GROUP BY name
HAVING AVG(value) > 50.0;
```

---

## ORDER BY {#order-by}

```text
'ORDER BY' sort_key [ ',' sort_key ]*
```

```sql
SELECT name, value FROM sensor_log ORDER BY value DESC;
SELECT name, value FROM sensor_log ORDER BY name ASC, value DESC;
```

Machbase 9.0 Standard Edition の `LAG(id, 1) OVER (PARTITION BY topic ORDER BY id)` は TEXT のトピック別に直前の
ID を求めます。SELECT 末尾の `ORDER BY topic, id` は結果を並べ替えます。ウィンドウ内の `ORDER BY topic` は TEXT のため `ERR-02353`
になります。[TEXT でパーティションを分ける](/ja/dbms/sql/syntax/window-function-over-syntax/#text-partition)

---

### NULL の位置と複数キー {#order90}

{{< dbms_since "v9.0.0" >}}

次の LOOKUP テーブルはページングとウィンドウ関数の実習でも使用します。同名のテーブルがないことを確認し、文ごとに実行してください。

```sql
CREATE LOOKUP TABLE MB90_Q45S (
    id INTEGER PRIMARY KEY, v INTEGER, s VARCHAR(24)
);
INSERT INTO MB90_Q45S VALUES (1, NULL, NULL);
INSERT INTO MB90_Q45S VALUES (2, 30, 'c');
INSERT INTO MB90_Q45S VALUES (3, 10, 'a');
INSERT INTO MB90_Q45S VALUES (4, NULL, NULL);
INSERT INTO MB90_Q45S VALUES (5, 20, 'b');
```

```sql
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS FIRST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v DESC NULLS FIRST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v DESC NULLS LAST, id;
```

| ORDER BY v | id |
|---|---|
| ASC NULLS FIRST | 1, 4, 3, 5, 2 |
| ASC NULLS LAST | 3, 5, 2, 1, 4 |
| DESC NULLS FIRST | 1, 4, 2, 5, 3 |
| DESC NULLS LAST | 2, 5, 3, 1, 4 |

既定では昇順で NULL が先頭、降順で末尾です。キーごとに指定し、最後に一意な id を置くと同値でも順序が安定します。

```sql
SELECT id, v, s FROM MB90_Q45S
ORDER BY v DESC NULLS LAST, s ASC NULLS FIRST, id;
SELECT id FROM MB90_Q45S ORDER BY v, id;
SELECT id FROM MB90_Q45S ORDER BY v DESC, id;
```

## LIMIT {#limit}

{{< sql_syntax name="limit" >}}

{{< sql_syntax name="offset" >}}

```text
'LIMIT' [ offset ',' ] row_count
'LIMIT' row_count [ 'OFFSET' offset ]
```

`LIMIT 20, 10` は 20 行を飛ばし、最大 10 行を読み取ります。`LIMIT 10 OFFSET 20` と同じです。以下の 2 例は並べ替えの基準を指定していません。再実行時にも同じ行を得るには、一意に順序を決められるキーまで `ORDER BY` に含めてください。

```sql
-- 先頭10件のみ参照
SELECT * FROM sensor_log LIMIT 10;

-- 11件目から10件を参照
SELECT * FROM sensor_log LIMIT 10, 10;
```

---

### OFFSET, FETCH {#page90}

{{< dbms_since "v9.0.0" >}}

[先ほどの並べ替えの例](#order90)の 5 行から先頭行を飛ばして 2 行を読み取ります。最初の 2 つの結果は 2 と 3 で、括弧を使う最後の結果は 3 と 4 です。

```sql
SELECT id FROM MB90_Q45S ORDER BY id OFFSET 1 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id FROM MB90_Q45S ORDER BY id FETCH FIRST 2 ROWS ONLY OFFSET 1;
SELECT id FROM MB90_Q45S ORDER BY id OFFSET (2) ROWS FETCH NEXT (2) ROWS ONLY;
```

| OFFSET / FETCH | LIMIT | id |
|---|---|---|
| `FETCH FIRST ROW ONLY` | `LIMIT 1` | 1 |
| `OFFSET 1 ROW FETCH NEXT 2 ROWS ONLY` | `LIMIT 2 OFFSET 1`, `LIMIT 1,2` | 2, 3 |
| `OFFSET 3` | `LIMIT ALL OFFSET 3` | 4, 5 |
| `FETCH FIRST 0 ROWS ONLY` | `LIMIT 0` | ∅ |

件数には 0～9223372036854775807 の整数、NULL、位置指定または名前付きのバインドを使います。括弧は 1 組まで指定できます。SQL に直接書く場合、負数、小数、列、計算式は使用できません。OFFSET NULL は 0、FETCH NULL は無制限です。LIMIT のバインドには従来の規則が適用されるため、無制限にする場合は LIMIT ALL を指定します。

```sql
SELECT 1 OFFSET NULL FETCH NEXT NULL ROWS ONLY;
SELECT 1 FETCH FIRST 0 ROWS ONLY;
```

上の結果は 1 行と 0 行です。LIMIT と FETCH の併用、OFFSET の重複、WITH TIES、PERCENT は使えません。各ページの id は (3, 5)、(2, 1)、(4) です。

```sql
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 0 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 2 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 4 ROWS FETCH NEXT 2 ROWS ONLY;
```

CTE の結果には 2、3、4 が残ります。外側の SELECT で降順に並べて 1 行飛ばすと 3 になります。

```sql
WITH c AS (
    SELECT id FROM MB90_Q45S ORDER BY id OFFSET 1 ROWS FETCH FIRST 3 ROWS ONLY
)
SELECT id FROM c ORDER BY id DESC OFFSET 1 FETCH NEXT ROW ONLY;
```

[ウィンドウ関数](/ja/dbms/sql/syntax/window-function-over-syntax/#peers90)と [SDK](/ja/dbms/connect/concepts-common/#paging90) の実習後に削除します。

```sql
DROP TABLE MB90_Q45S;
```

### 浮動小数点で渡す行数 {#page-binds}

{{< dbms_since "v9.0.0" >}}

SQL には整数で行数を書きます。`LIMIT`、`OFFSET`、`FETCH` に FLOAT・DOUBLE を**バインド**すると、最も近い整数に丸めてから範囲を検査します。ちょうど中間なら偶数に丸めます。

| バインド値 | 適用値 |
|---|---|
| −0.5, −0.1, 0.5 | 0 |
| 1.5, 2.5 | 2 |
| 3.5 | 4 |

```sql
SELECT ID FROM MB90_Q45S ORDER BY ID LIMIT ? OFFSET ?;
```

上のサンプルで `2.5` と `1.5` を順にバインドすると、2 行を飛ばして ID 3、4 を返します。
丸めた結果が負数（`-0.6` は −1）または 2⁶³ 以上になる値、NaN、無限大は LIMIT・FETCH で `ERR-02852`、OFFSET で `ERR-02853` になります。

## DURATION {#duration}

LOG テーブルの `_arrival_time` を基準に検索範囲を指定します。装置が記録した測定時刻とサーバー到着時刻が異なる場合は、目的に合う基準を選びます。TAG の時間軸やユーザー定義の時刻列を制限するには `WHERE` を使います。

| サーバー設定 | 文の中の位置 |
|---|---|
| `PARSER_COMPATIBILITY=0`（既定） | `WHERE` の後、`GROUP BY` と `ORDER BY` の前 |
| 従来の互換設定（0 以外） | `ORDER BY` や `LIMIT` の後、SELECT の末尾 |

既存 SQL の位置が異なる場合は、先にサーバー設定を確認し、その接続に合う位置に一度だけ指定します。

```text
duration_expr ::=
    'ALL'
  | number time_unit
  | number time_unit 'BEFORE' ( number time_unit | datetime_expr )
  | number time_unit 'AFTER' datetime_expr
  | 'FROM' datetime_expr 'TO' datetime_expr

time_unit ::= 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND'
```

```sql
-- 直近1時間のデータ
SELECT * FROM sensor_log DURATION 1 HOUR;

-- 1日前の時刻までの1時間
SELECT * FROM sensor_log DURATION 1 HOUR BEFORE 1 DAY;

-- 明示的な範囲
SELECT * FROM sensor_log
DURATION FROM TO_DATE('2024-01-01','YYYY-MM-DD')
         TO TO_DATE('2024-01-31','YYYY-MM-DD');
```

`FROM ... TO ...` は開始・終了時刻の両方を含みます。最後の検索の終端は**1 月 31 日の午前 0 時**なので、同日の日中の記録は入りません。固定期間を再現するには[開始・終了時刻と方向](/ja/dbms/sql/relative-time/)を確認してください。

---

## JOIN {#join}

以下の通常の結合では、`sensor_log` に `id`、`name`、`value` があり、`devices` には同じ型で比較できる `device_id` と `name`、位置を示す `location` 列があるとします。専用の実習テーブルが必要な場合は[3 テーブルの結合](#multi-inner-join)から始めてください。

### INNER JOIN (カンマ形式) {#inner-join-comma-syntax}

```sql
SELECT t1.id, t2.name
  FROM sensor_log t1, devices t2
 WHERE t1.id = t2.device_id AND t1.value > 50;
```

### ANSI JOIN {#ansi-join}

```sql
-- INNER JOIN
SELECT t1.id, t2.name
  FROM sensor_log t1
  INNER JOIN devices t2 ON (t1.id = t2.device_id)
 WHERE t1.value > 50;

-- LEFT OUTER JOIN
SELECT t1.id, t2.location
  FROM sensor_log t1
  LEFT OUTER JOIN devices t2 ON (t1.name = t2.name);

-- RIGHT OUTER JOIN
SELECT t1.value, t2.name
  FROM sensor_log t1
  RIGHT OUTER JOIN devices t2 ON (t1.name = t2.name);
```

`INNER JOIN` は両側が一致する行だけを残します。`LEFT OUTER JOIN` は装置登録のないログも、`RIGHT OUTER JOIN` はログのない装置も残します。一致相手がない側の列は NULL です。`FULL OUTER JOIN` には対応していません。

### 複数の INNER JOIN で前のテーブルを参照する {#multi-inner-join}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition では通常の `INNER JOIN` の `ON` 条件に、**先に登場したテーブルの 1 つ以上と、新たに追加する右側のテーブル**を一緒に指定できます。`JOIN` と `INNER JOIN` は同じです。

例えば、測定テーブル H に S を ID で結合した後、装置テーブル A も H の装置キー K で直接結合できます。

```text
S ─── H.ID = S.ID ─── H ─── H.K = A.K ─── A
```

[実習ファイル一式](/assets/dbms/ja/9.0/sql/inner-join/samples.zip) ·
[期待結果](/assets/dbms-9.0/sql/inner-join/expected.json)

#### 実習データの準備 {#prepare-the-sample-data}

以下の 3 つのテーブルが存在しない実習用 DB で各文を一度ずつ順番に実行します。05 では H に 2 行追加するため、先に 02～04 を実行してください。

[01-setup.sql](/assets/dbms-9.0/sql/inner-join/01-setup.sql)

```sql
CREATE LOG TABLE P169U_H (ID INTEGER, K INTEGER);
CREATE LOG TABLE P169U_S (ID INTEGER, K INTEGER);
CREATE LOG TABLE P169U_A (ID INTEGER, K INTEGER);
INSERT INTO P169U_H VALUES (1, 9);
INSERT INTO P169U_S VALUES (1, 10);
INSERT INTO P169U_A VALUES (1, 9);
```

| テーブル | 別名 | ID | K |
|---|---|---:|---:|
| P169U_H | H | 1 | 9 |
| P169U_S | S | 1 | 10 |
| P169U_A | A | 1 | 9 |

#### 1 つのテーブルに 2 つのテーブルを結合する {#join-two-tables-to-the-same-table}

[02-multiple-join.sql](/assets/dbms-9.0/sql/inner-join/02-multiple-join.sql)

```sql
SELECT H.ID
  FROM P169U_H H
  JOIN P169U_S S ON H.ID = S.ID
  JOIN P169U_A A ON H.K = A.K;
```

| ID |
| ---: |
| 1 |

最初の `ON` は H と S で ID がともに 1 の行を結合します。次の `ON` では H と A の K がともに 9 なので 1 行になります。最後の条件を `S.K = A.K` に変えると 10 と 9 を比較するため、結果は 0 行です。

#### 前に指定した 2 つのテーブルの列を一緒に使う {#use-columns-from-two-earlier-tables-together}

A の装置キーが H と、測定 ID が S と一致する必要がある場合は、2 つの条件を `AND` で結びます。

[03-composite.sql](/assets/dbms-9.0/sql/inner-join/03-composite.sql)

```sql
SELECT H.ID, S.K AS S_KEY, A.K AS A_KEY
  FROM P169U_H H
  JOIN P169U_S S ON H.ID = S.ID
  JOIN P169U_A A ON H.K = A.K AND S.ID = A.ID;
```

| ID | S_KEY | A_KEY |
| ---: | ---: | ---: |
| 1 | 10 | 9 |

一致する行が複数あれば、条件を満たすすべての組み合わせを返します。両方が NULL でも `=` では一致しません。

#### 旧バージョンと Cluster で同じ結果を得る {#inner-join-compat}

旧バージョンの Standard と Cluster の通常の INNER JOIN では、各 `ON` が直前のテーブルと新しいテーブルを参照する必要があります。02
の条件を保つにはテーブルをカンマで列挙し、両条件を `WHERE` に記述します。

[04-compatibility.sql](/assets/dbms-9.0/sql/inner-join/04-compatibility.sql)

```sql
SELECT H.ID
  FROM P169U_H H, P169U_S S, P169U_A A
 WHERE H.ID = S.ID AND H.K = A.K;
```

| ID |
| ---: |
| 1 |

この書き換えは通常の INNER JOIN に使います。`LEFT JOIN`
に変えると右側に一致する行がなくても左行を残します。[通常の JOIN と時系列 JOIN の比較](/ja/dbms/query/joins/ordinary/)

#### 自己結合で範囲内の値を探す {#inner-self-range}

Standard で H に 2 行を追加した後、同じテーブルを 3 回参照します。この文では A と B がそれぞれ区間の開始と終了、C が区間内で探す値を表します。

[05-self-join.sql](/assets/dbms-9.0/sql/inner-join/05-self-join.sql)

```sql
INSERT INTO P169U_H VALUES (2, 9);
INSERT INTO P169U_H VALUES (3, 4);

SELECT A.ID AS LO_ID, B.ID AS HI_ID, C.ID AS MATCH_ID
  FROM P169U_H A
  JOIN P169U_H B ON A.ID < B.ID
  JOIN P169U_H C ON C.ID BETWEEN A.ID AND B.ID
 ORDER BY A.ID, B.ID, C.ID;
```

| LO_ID | HI_ID | MATCH_ID |
| ---: | ---: | ---: |
| 1 | 2 | 1 |
| 1 | 2 | 2 |
| 1 | 3 | 1 |
| 1 | 3 | 2 |
| 1 | 3 | 3 |
| 2 | 3 | 2 |
| 2 | 3 | 3 |

`BETWEEN` は両端を含みます。区間 (1, 2) で 2 行、(1, 3) で 3 行、(2, 3) で 2 行の合計 7 行です。

#### 実習用テーブルの削除 {#clean-up-the-lab-tables}

実習で作成した 3 つのテーブルとデータを削除します。

[06-cleanup.sql](/assets/dbms-9.0/sql/inner-join/06-cleanup.sql)

```sql
DROP TABLE P169U_A;
DROP TABLE P169U_S;
DROP TABLE P169U_H;
```

### ON から参照できる入力 {#inner-join-scope}

Machbase 9.0 Standard Edition で `FROM H` の後に S、A、B を順に INNER JOIN するときは、各段階の `ON` から新しい入力とそれまでの入力の 1 つ以上を参照します。参照範囲は SQL に書いた順序で決まります。

| 段階 | 前の入力 | 新しい入力 | 条件の例 |
|---|---|---|---|
| 1 | H | S | `H.ID = S.ID` |
| 2 | H, S | A | `H.K = A.K AND S.ID = A.ID` |
| 3 | H, S, A | B | `H.ID = B.ID` |

**参照範囲は ON 全体で確認します。** 個々の `AND` 項には片側だけのフィルターを指定できます。すべての入力がつながっているかは `ON` と `WHERE` を合わせて確認します。

例えば `ON H.ID > 0 AND A.K > 0` は両側を個別に絞るだけです。既存の文では `WHERE H.ID = A.ID`
が結合条件になる場合があります。新しい文ではテーブル間の関係を `ON` に書くと確認しやすくなります。

外部結合や時系列 JOIN を組み合わせる場合は各 JOIN の入力順と照合規則に従います。テーブル種別ごとの制約も引き続き適用されます。

### JOIN エラーの対処 {#inner-join-errors}

H と S に A を追加する段階で次の点を確認してください。後で結合する B を先に参照した場合と、現在の段階で必要な結合条件が抜けている場合とでは、エラー番号が異なります。

| エラー | 条件の例 | 確認事項 |
|---|---|---|
| [`ERR-02393`](/ja/dbms/reference/error-codes/#join-future) | `A.ID = B.ID` | B は未登場です。B を結合する段階で参照します。|
| `ERR-02101` | `H.K = S.K` | 新しい入力 A がありません。|
| `ERR-02101` | `A.ID > 0`, `1 = 1` | 前の入力と新しい入力の両方を参照します。|
| `ERR-02101` | `H.ID > 0 AND A.K > 0` | `WHERE` を含めても A をつなぐ条件がありません。|
| `ERR-02014` | `ID = A.ID` | `H.ID` や `S.ID` のように対象の別名を指定します。|
| `ERR-02236` | FROM に 33 入力を指定 | 1 つの SELECT につき最大 32 入力です。自己結合の別名も個別に数えます。|

---

## SERIES BY {#series-by}

並べ替えた結果から、条件を連続して満たす区間を求めます。`WHERE` で途中の行を先に取り除くと、別々の区間が 1 つにまとまる場合があります。以下の `t1` は[実習データ](/ja/dbms/sql/syntax/series-syntax/)で準備できます。

```text
'ORDER BY' expr 'SERIES BY' condition_expr
```

```sql
-- C2 > 1を連続して満たすレコード群を参照
SELECT c1, c2, SERIESNUM() AS grp
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

---

## SUBQUERY {#subquery}

インラインビュー、保存したビュー、CTE を結合する場合、外側の `ON` では各入力の SELECT リストで公開した列と別名を使います。ON 内のスカラーサブクエリと
`IN (subquery)` の制約も引き続き適用されます。[ON の参照範囲](#inner-join-scope)

```sql
-- FROM句のサブクエリ（インラインビュー）
SELECT a.name, a.avg_val
  FROM (SELECT name, AVG(value) AS avg_val FROM sensor_log GROUP BY name) a
 WHERE a.avg_val > 50;

-- WHERE句のサブクエリ
SELECT * FROM sensor_log
 WHERE value > (SELECT AVG(value) FROM sensor_log);

-- IN句のサブクエリ
SELECT * FROM sensor_log
 WHERE name IN (SELECT name FROM devices WHERE status = 'ACTIVE');
```

### 外側の行に応じて存在を確認する {#test-for-a-match-based-on-the-outer-row}

{{< dbms_since "v9.0.0" >}}

Standard Edition の `WHERE EXISTS` 内では外側の行の列を参照できます。以下では独立した実習用 DB で LOOKUP テーブル `Q45COR` を作成し、外側の行ごとに条件を検査します。

```sql
CREATE LOOKUP TABLE Q45COR(id INTEGER PRIMARY KEY);
INSERT INTO Q45COR VALUES (1);
INSERT INTO Q45COR VALUES (2);
SELECT id FROM Q45COR o
WHERE EXISTS (SELECT 1 WHERE o.id = 2)
ORDER BY id;
```

ID 1 では内側のクエリが 0 行、ID 2 だけが 1 行となるため、結果は ID 2 の 1 件です。`JOIN ... ON` のスカラーサブクエリと `IN (SELECT ...)` には別の制限があります。[複数の入力を組み合わせるときの制約](/ja/dbms/sql/syntax/cte-syntax/#joining-multiple-tables)を確認してください。検索後は自分で作成した `Q45COR` だけを `DROP TABLE Q45COR;` で削除します。

---

## CASE 式 {#case-expressions}

{{< sql_syntax name="case" >}}

`CASE` は上から順に見て最初に一致する条件の結果を使います。一致する条件も `ELSE` もなければ NULL です。以下の分類例では 80 以上を最初に確認します。値が NULL なら両方の条件を満たさないため `LOW` になります。未受信の状態を別に表示するには、先頭に `WHEN value IS NULL THEN 'UNKNOWN'` を追加します。

```text
-- simple CASE
CASE expr
    WHEN value1 THEN result1
    [ WHEN value2 THEN result2 ... ]
    [ ELSE default_result ]
END

-- searched CASE
CASE
    WHEN condition1 THEN result1
    [ WHEN condition2 THEN result2 ... ]
    [ ELSE default_result ]
END
```

```sql
SELECT name,
       value,
       CASE
           WHEN value >= 80 THEN 'HIGH'
           WHEN value >= 40 THEN 'MID'
           ELSE 'LOW'
       END AS level
  FROM sensor_log;
```

### CASE の数値結果型 {#case-number}

{{< dbms_since "v9.0.0" >}}

整数と浮動小数点だけの分岐で LONG または ULONG と FLOAT・DOUBLE を混在させると、順序にかかわらず `DECIMAL(65,30)` を返します。

```sql
SELECT CASE WHEN 1 = 1 THEN CAST(9007199254740993 AS LONG)
            ELSE CAST(-2.5 AS DOUBLE) END AS V;
```

結果は `9007199254740993` の末尾の 3 まで保持します。選択された値が整数部 35 桁、小数部 30 桁に損失なく収まらなければ変換エラーです。たとえば `1e-31` は 0 に変換されません。
SELECT で既に DECIMAL の分岐と FLOAT・DOUBLE の分岐があれば結果は DOUBLE となり、大きな整数は丸められる場合があります。既存 VIEW の定義型、実際の結果型、アプリの型対応を照合してください。

---

## PIVOT {#pivot}

インラインビューの集計結果を行から列に変換します。以下は単一集約の基本形です。複数集約や動的な列の指定には[PIVOT の全構文](/ja/dbms/sql/syntax/pivot-syntax/#pivot-bnf)を使用してください。

```text
'PIVOT' '(' aggregate_func '(' column ')' 'FOR' pivot_column 'IN' '(' value_list ')' ')'
```

```sql
SELECT *
  FROM (SELECT regtime, tagid, dvalue FROM result_d)
 PIVOT (SUM(dvalue) FOR tagid IN ('AXIS_X', 'AXIS_Y', 'AXIS_Z'));
```

---

## UNION ALL {#union-all}

```text
select_stmt 'UNION ALL' select_stmt
```

2 つの SELECT 結果を[列位置に従って連結](/ja/dbms/sql/syntax/set-operator-syntax/)します。列数が同じで、各位置の型に互換性が必要です。通常の集合演算は `UNION ALL` だけに対応します。再帰 CTE 内では初期項と再帰項を結ぶ `UNION` も使用できます。

```sql
SELECT id, name FROM table_a
UNION ALL
SELECT id, name FROM table_b;
```

---

## SAVE DATA INTO {#save-data-into}

SELECT 結果を[サーバー上の CSV ファイルに保存](/ja/dbms/sql/syntax/save-data-into-syntax/)します。同名のファイルがある場合は新しいパスを指定してください。

```text
'SAVE DATA INTO' 'file_path'
    [ 'HEADER' ( 'ON' | 'OFF' ) ]
    [ ( 'FIELDS' | 'COLUMNS' )
        [ 'TERMINATED BY' char ]
        [ 'ENCLOSED BY' char ] ]
    [ 'ENCODED BY' encoding ]
    'AS' select_stmt
```

```sql
SAVE DATA INTO '/tmp/sensor_data.csv' HEADER ON AS SELECT * FROM sensor_log;
```

---

## 関連ドキュメント {#related-documentation}

- [WITH / CTE](/ja/dbms/sql/syntax/cte-syntax/) — 非再帰 CTE と再帰 CTE
- [建物別のセンサー集計実習](/ja/dbms/tables/tag/patterns-scenarios/#building-sensors)
- [ヒント辞典](/ja/dbms/sql/syntax/select-hint-syntax/) - SELECT クエリの性能最適化ヒント
- [SERIES BY](/ja/dbms/sql/syntax/series-syntax/) - 連続条件によるグループ化の詳細
- [PIVOT](/ja/dbms/sql/syntax/pivot-syntax/) - 行から列への変換の詳細例
- [SEARCH/ESEARCH/REGEXP](/ja/dbms/sql/syntax/search-esearch-regexp-syntax/) - テキスト検索の詳細
- [DURATION 相対時間式](/ja/dbms/sql/relative-time/) - 時間範囲式の全一覧

## 引用したファイルパスと DFQ {#quoted-file-paths-and-dfq}

{{< dbms_since "v9.0.0" >}}

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
SELECT * FROM "/srv/dfq/sensor.csv" LIMIT 3;
SELECT id,v FROM READ('/srv/dfq/sensor.csv','type.v=LONG') WHERE v>=30;
```

引用名は既存テーブルとビューを優先し、見つからない場合だけファイル照会を試みます。リレーションの SELECT 権限エラーをファイル読込へ切り替えることはありません。修飾されたリレーション名と非引用名は既存の SQL 関係規則です。オプションが必要なら明示的な[READ](/ja/dbms/sql/syntax/read-syntax/)を使ってください。
