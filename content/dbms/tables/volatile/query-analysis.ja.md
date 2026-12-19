---
type: dbms
title: VOLATILE の最新状態と欠損値の検索
weight: 50
toc: true
description: 停止した機器の 0 と未測定の NULL を区別し、ソート条件とページ境界による行の並びを確認します。
nextstep: tables/volatile/index-performance
aliases:
  - /dbms/volatile-table-usage/query-analysis/
  - /dbms-9.0/volatile-table-usage/query-analysis/
---

{{< dbms_since >}}

ダッシュボードに数値が出ない場合、まず原因を切り分けます。機器が停止して測定値が 0 の場合、測定に失敗して NULL の場合、キャッシュ自体が空の場合では対応が異なります。

| 表示する状態 | 確認方法 |
|---|---|
| 稼働中 | 下の[キー検索](#query-volatile-primary-key)で `DEV-01` の `RUNNING` と 42.5 を確認 |
| 停止 | `DEV-02` の `STOPPED` と数値 0 を区別して保存 |
| 測定値なし | [欠測値の並べ替え](#volatile-null-pages)で NULL と数値を区別 |
| 機器の行がない | [再起動と初期ロード](/ja/dbms/tables/volatile/operations-lifecycle/)および機器が登録済みかを確認 |

<a id="original-85-querying-data"></a>

## サンプルデータの準備 {#prepare-example-data}

VOLATILE テーブルは、他のテーブルタイプと同様に`SELECT`文で検索します。次の例は、最後のクリーンアップ文まで順に実行できます。

```sql
CREATE VOLATILE TABLE ch10_query (
    device_id  VARCHAR(64) PRIMARY KEY,
    status     VARCHAR(16),
    value      DOUBLE,
    updated_at DATETIME
);

INSERT INTO ch10_query VALUES ('DEV-01', 'RUNNING', 42.5, NOW);
INSERT INTO ch10_query VALUES ('DEV-02', 'STOPPED', 0, NOW);
```

<a id="query-volatile-primary-key"></a>

## PRIMARY KEY による検索 {#primary-key-lookups}

キー条件は、最新状態キャッシュの単一行検索に適しています。

```sql
SELECT device_id, status, value, updated_at
FROM ch10_query
WHERE device_id = 'DEV-01';
```

<a id="query-volatile-index"></a>

## 一般条件による検索 {#queries-with-general-predicates}

`PRIMARY KEY`以外の列で繰り返し検索する場合は、セカンダリインデックスを検討します。

```sql
CREATE INDEX ch10_query_status_idx ON ch10_query(status);

SELECT device_id, value, updated_at
FROM ch10_query
WHERE status = 'RUNNING';
```

インデックスもメモリを使用するため、実際の検索に必要な列だけに作成します。

<a id="query-volatile-temporary-analysis"></a>

## 一時集計の検索 {#query-temporary-aggregates}

短周期の集計結果を保存すると、ダッシュボードやアラーム判定の繰り返し計算を減らせます。

```sql
CREATE VOLATILE TABLE ch10_query_summary (
    summary_key VARCHAR(96) PRIMARY KEY,
    sensor_id   VARCHAR(64),
    bucket_time DATETIME,
    avg_value   DOUBLE,
    max_value   DOUBLE,
    sample_cnt  LONG
);

INSERT INTO ch10_query_summary
VALUES ('TEMP-01:2026-01-01T00:00', 'TEMP-01', TO_DATE('2026-01-01 00:00:00'),
        21.5, 23.0, 60);

SELECT sensor_id, bucket_time, avg_value, max_value
FROM ch10_query_summary
WHERE sensor_id = 'TEMP-01'
ORDER BY bucket_time DESC
LIMIT 10;

DROP TABLE ch10_query_summary;
DROP TABLE ch10_query;
```

集計結果を長期保持する必要がある場合は、LOG または TRANSACTION テーブルに定期的にコピーします。

<a id="query-volatile-limitations"></a>

## クエリの注意事項 {#query-considerations}

- サーバー再起動後はデータが空になるため、初期ロードの実施を先に確認します。
- キー検索が中心なら`PRIMARY KEY`を指定します。
- 範囲検索やソートで頻繁に使用する列には、セカンダリインデックスを検討します。
- 重要な元データは永続テーブルに保存し、VOLATILE はキャッシュとして使用します。

<a id="volatile-null-pages"></a>

## 欠損値を含むページの取得 {#page-through-rows-with-missing-values}

{{< dbms_since "v9.0.0" >}}

再起動後に残す必要がない状態を VOLATILE テーブルに保存します。3、6、9 番は測定値がありません。

```sql
CREATE VOLATILE TABLE MB90_queue (
    id INTEGER PRIMARY KEY, v INTEGER, tm DATETIME
);
INSERT INTO MB90_queue VALUES (1, 1, NOW());
INSERT INTO MB90_queue VALUES (2, 2, NOW());
INSERT INTO MB90_queue VALUES (3, NULL, NOW());
INSERT INTO MB90_queue VALUES (4, 4, NOW());
INSERT INTO MB90_queue VALUES (5, 5, NOW());
INSERT INTO MB90_queue VALUES (6, NULL, NOW());
INSERT INTO MB90_queue VALUES (7, 7, NOW());
INSERT INTO MB90_queue VALUES (8, 8, NOW());
INSERT INTO MB90_queue VALUES (9, NULL, NOW());
INSERT INTO MB90_queue VALUES (10, 10, NOW());
SELECT id, v FROM MB90_queue
ORDER BY v ASC NULLS LAST, id
OFFSET 6 ROWS FETCH NEXT 3 ROWS ONLY;
SELECT id, v FROM MB90_queue
ORDER BY v DESC NULLS FIRST, id
OFFSET 2 ROWS FETCH NEXT 2 ROWS ONLY;
```

2 つのクエリでは並べ替えの基準が異なります。`OFFSET` は先頭から読み飛ばす行数、`FETCH NEXT` はその後に読み込む行数です。

| 並べ替え | スキップした ID | 取得した ID | 理由 |
|---|---|---|---|
| 昇順、NULL は末尾 | 1, 2, 4, 5, 7, 8 | 10, 3, 6 | 数値 10 の後に NULL の 3 番と 6 番が続く |
| 降順、NULL は先頭 | 3, 6 | 9, 10 | 3 番目の NULL である 9 番の後に最大の数値 10 が続く |

2 番目のソートキーに `id` を使うと、値がすべて NULL の 3、6、9 も順序が一定になります。続けて同じ接続で直近 6 時間に入力した 10 行を照会し、整理します。

```sql
SELECT tm AS "time", v AS "value"
FROM MB90_queue
WHERE tm >= NOW() - INTERVAL '6 hours'
  AND tm <= NOW()
ORDER BY tm, id;
DROP TABLE MB90_queue;
```
