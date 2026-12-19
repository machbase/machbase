---
type: dbms
title: TRANSACTION の注文検索と集計
weight: 50
toc: true
description: 同時刻の注文を並べ、状態と日付による絞り込み、商品との結合、JSON パス別の結果を確認します。
nextstep: tables/transaction/join-relational-query
aliases:
  - /dbms/rdb-table-usage/query-analysis/
  - /dbms-9.0/rdb-table-usage/query-analysis/
---

{{< dbms_since "v8.7.0" >}}

1 月 1 日の未処理注文を照会します。注文 1001 と 1002 の時刻はどちらも 10 時です。時刻だけでは順序が定まらないので、2 番目のソートキーに注文番号を指定します。

| 注文 | サンプルに含めた理由 |
|---|---|
| 1001, 1002 | 時刻は同じで商品が異なる。順序と商品名を比較 |
| 1003 | 1 月 2 日 0 時、発送済み。1 月 1 日の処理待ち一覧から除外 |

まず[時間範囲と並べ替え](#query-rdb-filter-sort-limit)を確認し、結合後に件数が変わる場合は[注文と商品の対応関係](/ja/dbms/tables/transaction/join-relational-query/)を確認してください。

<a id="query-rdb-basic-select"></a>

<a id="prepare-example-data-ref"></a>

## 実習データの準備 {#prepare-example-data}

```sql
CREATE TRANSACTION TABLE ch8_query (
    order_id LONG PRIMARY KEY,
    customer VARCHAR(32),
    item_id  LONG,
    amount   DECIMAL(18,2),
    status   VARCHAR(16),
    ordered  DATETIME
);
CREATE TRANSACTION TABLE ch8_query_product (id LONG PRIMARY KEY, name VARCHAR(64));
INSERT INTO ch8_query_product VALUES (42, 'Pump');
INSERT INTO ch8_query_product VALUES (43, 'Valve');

INSERT INTO ch8_query VALUES (
    1001, 'C-01', 42, 10.25, 'PENDING', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'));
INSERT INTO ch8_query VALUES (
    1002, 'C-01', 43, 20.50, 'PENDING', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'));
INSERT INTO ch8_query VALUES (
    1003, 'C-02', 42, 30.75, 'SHIPPED', TO_DATE('2026-01-02', 'YYYY-MM-DD'));

SELECT order_id, amount, status FROM ch8_query WHERE order_id = 1001;
```

1001・10.25・PENDING が返されます。

<a id="query-rdb-filter-sort-limit"></a>

<a id="time-predicates-and-sorting-ref"></a>

## 時間条件とソート {#time-predicates-and-sorting}

```sql
SELECT order_id, amount FROM ch8_query
 WHERE ordered >= TO_DATE('2026-01-01', 'YYYY-MM-DD')
   AND ordered <  TO_DATE('2026-01-02', 'YYYY-MM-DD')
   AND status = 'PENDING'
 ORDER BY ordered DESC, order_id DESC
 LIMIT 1;
```

1002 の 1 行が選択されます。ordered が同じでも order_id で順序を固定しました。LIMIT だけでは期待した順序は保証されません。
連続した日別集計では開始を含めて終了を除く条件で、境界の重複を防げます。LOG 専用の DURATION や自動の _arrival_time は TRANSACTION には適用されません。

<a id="query-rdb-join"></a>

<a id="join-with-reference-data-ref"></a>

## マスターデータとの結合 {#join-with-reference-data}

```sql
SELECT o.order_id, p.name, o.amount
  FROM ch8_query o JOIN ch8_query_product p ON o.item_id = p.id
 WHERE o.customer = 'C-01'
 ORDER BY o.order_id;
```

結果は(1001, Pump, 10.25)、(1002, Valve, 20.50)です。この INNER JOIN では、対応するマスターデータがない注文は除外されます。
結合先に同じキーの行が複数あると結果が増えるため、キーの一意性も確認する必要があります。他のタイプとの結合は[JOIN の実習](/ja/dbms/tables/transaction/join-relational-query/)で説明します。

<a id="query-rdb-aggregation"></a>

<a id="aggregate-queries-ref"></a>

## 集計クエリ {#aggregate-queries}

```sql
SELECT status, COUNT(*) AS cnt, SUM(amount) AS total_amount
  FROM ch8_query GROUP BY status ORDER BY status;
```

PENDING は 2 件・30.75、SHIPPED は 1 件・30.75 です。インデックスがあっても、すべての集計が自動的に高速化するわけではありません。
範囲・グループ数・結果量を確認し、繰り返す業務では別途サマリーの作成を検討してください。

<a id="query-rdb-json"></a>

<a id="json-path-queries-ref"></a>

## JSON パスのクエリ {#json-path-queries}

```sql
CREATE TRANSACTION TABLE ch8_query_json (id INTEGER PRIMARY KEY, state JSON);
INSERT INTO ch8_query_json VALUES (1, '{"status":"ALARM","score":90}');
INSERT INTO ch8_query_json VALUES (2, '{"status":"NORMAL","score":10}');
INSERT INTO ch8_query_json VALUES (3, '{"score":20}');

SELECT id, state->'$.status' AS status FROM ch8_query_json
 WHERE state->'$.status' = 'ALARM'
 ORDER BY id;
```

行 1 だけが選択されます。パスが存在しない行と、条件値が異なる行を区別してサンプルを用意してください。矢印パスによる文字列比較と、数値抽出関数による比較を混同しないでください。
頻繁に使うパスには、[JSON パスインデックス](/ja/dbms/tables/transaction/index-performance/#index-strategy-rdb-json-path)を検討できます。

<a id="query-rdb-performance"></a>

<a id="indexes-and-execution-plans-ref"></a>

## インデックスと実行計画 {#indexes-and-execution-plans}

```sql
CREATE INDEX ch8_query_status_time ON ch8_query(status, ordered);
EXPLAIN SELECT order_id FROM ch8_query
 WHERE status = 'PENDING'
   AND ordered >= TO_DATE('2026-01-01', 'YYYY-MM-DD');
```

複合インデックスの先頭列と条件を合わせ、実際にそのインデックスが使われるかを `EXPLAIN` で確認してください。

```sql
DROP TABLE ch8_query_json;
DROP TABLE ch8_query_product;
DROP TABLE ch8_query;
```

結果が異なる場合は、集計や JOIN を複雑に分析する前に、元の件数、WHERE 条件、ソート基準を順に確認してください。
