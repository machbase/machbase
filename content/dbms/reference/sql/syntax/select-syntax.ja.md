---
type: docs
title: 'SELECT'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/select-syntax/
---

{{< dbms_since >}}

`SELECT`はMachbaseの各種テーブルからデータを参照・絞り込み・集計する構文です。

## SELECTの完全な構文

```sql
query_stmt ::=
    [ with_clause ]
    select_stmt

select_stmt ::=
    'SELECT' [ hint_clause ] target_list
    [ 'FROM' table_reference_list ]
    [ 'WHERE' condition_expr ]
    [ 'LATEST ON' timestamp_column 'PARTITION BY' key_list [ tie_clause ] ]
    [ sample_clause ]
    [ 'GROUP BY' expr_list ]
    [ 'HAVING' condition_expr ]
    [ subsample_clause ]
    [ 'WITH PROVENANCE' [ 'AS' alias ] ]
    [ 'ORDER BY' sort_key [ ',' sort_key ]* ]
    [ 'SERIES BY' condition_expr ]
    [ page_clause ]
    [ 'DURATION' duration_expr ]

sort_key ::= expr [ 'ASC' | 'DESC' ] [ 'NULLS FIRST' | 'NULLS LAST' ]
page_clause ::= 'LIMIT' [ offset ',' ] row_count
              | 'LIMIT' ( row_count | 'ALL' ) [ 'OFFSET' offset ]
              | 'OFFSET' offset [ 'ROW' | 'ROWS' ] [ fetch_clause ]
              | fetch_clause [ 'OFFSET' offset [ 'ROW' | 'ROWS' ] ]
fetch_clause ::= 'FETCH' ( 'FIRST' | 'NEXT' ) [ row_count ] ( 'ROW' | 'ROWS' ) 'ONLY'

-- Set operator
select_stmt 'UNION ALL' select_stmt
```

`DURATION`はこの構文全体の最後に記述します。
上記はSQL句の記述順序であり、内部の実行順序ではありません。

`with_clause`はStandard Editionで非再帰CTEを宣言します。構文と制約の詳細は
[WITH / CTE構文](../cte-syntax/)を参照してください。

### 時系列照会句

Standard Editionでは、SAMPLE BYをLATESTの後、GROUP BYの前に記述します。
SUBSAMPLEはHAVINGの後、WITH PROVENANCEは最終のORDER BYの前に記述します。
時系列JOINと入力のTIMESTAMPおよびWITH SOURCEはFROMの中で宣言します。
各句の完全なBNFと引数の制約は、以下のリファレンスで確認します。

| 構文 | 構文リファレンス |
|---|---|
| 時間軸、時系列JOIN、TIE | [TIMESTAMPと時系列JOIN](../time-series-join-syntax/) |
| グループごとの最新行 | [LATEST ON](../latest-on-syntax/) |
| バケット、補完、タイムゾーン、期待キー | [SAMPLE BY / FILL](../sample-fill-syntax/) |
| 元の行の選択 | [SUBSAMPLE](../subsample-syntax/) |
| 集計ウィンドウフレーム | [OVER / ROWS](../window-function-over-syntax/#rows-bnf) |
| ソース宣言と根拠JSON | [WITH SOURCE / WITH PROVENANCE](../source-provenance-syntax/) |

### 選択リスト（target_list）

```sql
target_list ::=
    '*'
  | target_expr ( ',' target_expr )*

target_expr ::=
    column_name [ 'AS' alias ]
  | expr [ 'AS' alias ]
  | '(' subquery ')' [ 'AS' alias ]
```

### FROM句

```sql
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

---

## FROM句のないSELECT

テーブルを参照せず、定数、算術式、単純な関数の結果を1行で返します。

```sql
SELECT 1;
SELECT 'alive';
SELECT 1 + 2;
SELECT ABS(-7);
SELECT SYSDATE;
```

---

### 条件による行数の確認

条件式、日時演算、並べ替え、ページングは Standard と Cluster で利用できます。次の EXISTS は Standard の例です。

{{< dbms_since "v9.0.0" >}}

FROM を省略すると1行から始まります。FALSE、NULL、LIMIT 0、OFFSET 1 では0行になります。

```sql
SELECT 1 AS n;
SELECT 1 AS n WHERE TRUE;
SELECT 1 AS n WHERE FALSE;
SELECT 1 AS n WHERE NULL;
SELECT 1 AS n LIMIT 0;
SELECT 1 AS n OFFSET 1;
SELECT 1 AS n WHERE TRUE OFFSET 0 ROWS FETCH NEXT ROW ONLY;
```

入力が空でもグループなしの集計は1行を返します。最初の COUNT は0、SUM は NULL です。HAVING または LIMIT で結果行を除外できます。

```sql
SELECT COUNT(*) AS n, SUM(1) AS s WHERE FALSE;
SELECT COUNT(*) AS n WHERE FALSE LIMIT 0;
SELECT COUNT(*) AS n HAVING COUNT(*) = 1;
SELECT 1 AS n HAVING FALSE;
```

0行のスカラー副問い合わせは NULL です。2番目は false と true、最後の2件はそれぞれ 2 を返します。

```sql
SELECT (SELECT 2 WHERE TRUE) AS v,
       (SELECT 3 WHERE FALSE) AS n;
SELECT EXISTS(SELECT 1 WHERE FALSE) AS a,
       NOT EXISTS(SELECT 1 OFFSET 1) AS b;
SELECT 1 AS i WHERE FALSE UNION ALL SELECT 2 AS i;
SELECT 1 AS i UNION ALL SELECT 2 AS i OFFSET 1 ROWS;
```

## WHERE句

ウィンドウ関数は同じ SELECT の `WHERE` を通過した行を対象に計算します。過去の行を含む累積和や全体件数を保つには、インラインビューで集計し、外側の SELECT
で表示する行を選びます。 [集計範囲と表示範囲](../../../../time-series-sql/rows/#filter-scope)

```sql
condition_expr ::=
    expr comparison_op expr
  | expr [ 'NOT' ] 'BETWEEN' expr 'AND' expr
  | column_name [ 'NOT' ] 'IN' '(' value_list | subquery ')'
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

### 主なWHERE演算子

| 演算子 | 説明 |
|--------|------|
| `=`, `<>`, `<`, `<=`, `>`, `>=` | 比較演算子 |
| `BETWEEN value1 AND value2` | 範囲条件 |
| `IN (value_list)` | 値リスト条件 |
| `IN (subquery)` | サブクエリIN |
| `RANGE n unit` | 現在時刻を基準とする時間範囲条件 |
| `SEARCH 'keyword'` | キーワードインデックスを使用するテキスト検索 |
| `ESEARCH 'pattern%'` | 拡張テキスト検索（%ワイルドカード） |
| `REGEXP 'pattern'` | 正規表現検索（インデックスを使用しない） |
| `IS NULL` / `IS NOT NULL` | NULL条件 |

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

---

## GROUP BY / HAVING

```sql
'GROUP BY' expr_list [ 'HAVING' condition_expr ]
```

```sql
SELECT name, AVG(value), MAX(value), COUNT(*)
  FROM sensor_log
 GROUP BY name
HAVING AVG(value) > 50.0;
```

---

## ORDER BY

```sql
'ORDER BY' sort_key [ ',' sort_key ]*
```

```sql
SELECT name, value FROM sensor_log ORDER BY value DESC;
SELECT name, value FROM sensor_log ORDER BY name ASC, value DESC;
```

Machbase 9.0 Standard Edition の `LAG(id, 1) OVER (PARTITION BY topic ORDER BY id)` は TEXT のトピック別に直前の
ID を求めます。SELECT 末尾の `ORDER BY topic, id` は結果を並べ替えます。ウィンドウ内の `ORDER BY topic` は TEXT のため `ERR-02353`
になります。 [TEXT でパーティションを分ける](../window-function-over-syntax/#text-partition)

---

### NULL の位置と複数キー {#order90}

{{< dbms_since "v9.0.0" >}}

並べ替え、ページング、ウィンドウ関数の共通例です。未使用の名前で各文を個別に実行します。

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

## LIMIT

```sql
'LIMIT' [ offset ',' ] row_count
```

```sql
-- 先頭10件のみ参照
SELECT * FROM sensor_log LIMIT 10;

-- 11件目から10件を参照
SELECT * FROM sensor_log LIMIT 10, 10;
```

---

### OFFSET, FETCH {#page90}

{{< dbms_since "v9.0.0" >}}

[上の5行](#order90)から先頭を飛ばして2行読みます。最初の2件は 2 と 3、括弧を使った最後の結果は 3 と 4 です。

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

件数は0～9223372036854775807の整数、NULL、位置または名前付きバインドで括弧は1組までです。負数、小数、列、計算式は使いません。NULL は OFFSET では0、FETCH
では上限なしです。LIMIT のバインドは従来の規則に従い、無制限は LIMIT ALL を使います。

```sql
SELECT 1 OFFSET NULL FETCH NEXT NULL ROWS ONLY;
SELECT 1 FETCH FIRST 0 ROWS ONLY;
```

上の結果は1行と0行です。LIMIT と FETCH の併用、OFFSET の重複、WITH TIES、PERCENT は使えません。各ページの id は (3, 5)、(2, 1)、(4) です。

```sql
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 0 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 2 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 4 ROWS FETCH NEXT 2 ROWS ONLY;
```

CTE は 2、3、4 を残します。外側で降順に並べ1行飛ばすと 3 です。

```sql
WITH c AS (
    SELECT id FROM MB90_Q45S ORDER BY id OFFSET 1 ROWS FETCH FIRST 3 ROWS ONLY
)
SELECT id FROM c ORDER BY id DESC OFFSET 1 FETCH NEXT ROW ONLY;
```

[ウィンドウ関数](../window-function-over-syntax/#peers90)と [SDK](../../../../development-tools-integration/concepts-common/#paging90) の実習後に削除します。

```sql
DROP TABLE MB90_Q45S;
```

## DURATION

`_arrival_time`列を基準に参照する時間範囲を指定します。

```sql
duration_expr ::=
    number time_unit [ ( 'BEFORE' | 'AFTER' ) number time_unit ]
  | 'FROM' datetime_expr 'TO' datetime_expr

time_unit ::= 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND'
```

```sql
-- 直近1時間のデータ
SELECT * FROM sensor_log DURATION 1 HOUR;

-- 1日前を基準とする1時間の範囲
SELECT * FROM sensor_log DURATION 1 HOUR BEFORE 1 DAY;

-- 明示的な範囲
SELECT * FROM sensor_log
DURATION FROM TO_DATE('2024-01-01','YYYY-MM-DD')
         TO TO_DATE('2024-01-31','YYYY-MM-DD');
```

---

## JOIN

### INNER JOIN (カンマ形式)

```sql
SELECT t1.id, t2.name
  FROM sensor_log t1, devices t2
 WHERE t1.id = t2.device_id AND t1.value > 50;
```

### ANSI JOIN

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

> FULL OUTER JOINはサポートしません。

---

## SERIES BY

ソート済みの結果から、条件を連続して満たすレコードのグループを抽出します。

```sql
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

## SUBQUERY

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

> 相関サブクエリ（外側のクエリの列を参照するサブクエリ）はサポートしません。

---

## CASE式

```sql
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

---

## PIVOT

インラインビューの集計結果を行から列へ変換します。

```sql
'PIVOT' '(' aggregate_func '(' column ')' 'FOR' pivot_column 'IN' '(' value_list ')' ')'
```

```sql
SELECT *
  FROM (SELECT regtime, tagid, dvalue FROM result_d)
 PIVOT (SUM(dvalue) FOR tagid IN ('AXIS_X', 'AXIS_Y', 'AXIS_Z'));
```

---

## UNION ALL

```sql
select_stmt 'UNION ALL' select_stmt
```

2つのSELECT結果を結合します。列数と型に互換性が必要です。重複を除去する`UNION`、`INTERSECT`、`EXCEPT`はサポートしません。

```sql
SELECT id, name FROM table_a
UNION ALL
SELECT id, name FROM table_b;
```

---

## SAVE DATA INTO

SELECT結果をCSVファイルに保存します。

```sql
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

## 関連ドキュメント

- [WITH / CTE syntax](../cte-syntax/) - 非再帰の共通テーブル式
- [ヒント辞典](../select-hint-syntax/) - SELECTクエリの性能最適化ヒント
- [SERIES BY](../series-syntax/) - 連続条件によるグループ化の詳細
- [PIVOT](../pivot-syntax/) - 行から列への変換の詳細例
- [SEARCH/ESEARCH/REGEXP](../search-esearch-regexp-syntax/) - テキスト検索の詳細
- [DURATION相対時間式](../../relative-time/) - 時間範囲式の全一覧

## 引用したファイルパスとDFQ

{{< dbms_since "v9.0.0" >}}

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
SELECT * FROM "/srv/dfq/sensor.csv" LIMIT 3;
SELECT id,v FROM READ('/srv/dfq/sensor.csv','type.v=LONG') WHERE v>=30;
```

引用名は既存テーブルとビューを優先し、見つからない場合だけファイル照会を試みます。
リレーションのSELECT権限エラーをファイル読込へ切り替えることはありません。
修飾されたリレーション名と非引用名は既存のSQL関係規則です。
オプションが必要なら明示的な[READ](../read-syntax/)を使ってください。
