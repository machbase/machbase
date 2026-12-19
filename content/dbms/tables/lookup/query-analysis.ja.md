---
type: dbms
title: LOOKUP のセンサー情報と TAG・LOG の結合
weight: 50
toc: true
description: ソウルの稼働中センサーに測定値 23.5 を結び付け、未登録や非稼働のセンサーが結果から外れる理由を確認します。
nextstep: tables/lookup/index-performance
aliases:
  - /dbms/lookup-table-usage/query-analysis/
  - /dbms-9.0/lookup-table-usage/query-analysis/
---

{{< dbms_since >}}

測定値は 2 件ありますが、稼働中のセンサー一覧と結合すると 1 件しか返りません。`TEMP-02` も値を送信しましたが、マスターテーブルで無効になっているためフィルターで除外されます。

| センサー | マスターテーブルの場所と状態 | TAG の値 | 最後の結合に含むか |
|---|---|---:|---|
| `TEMP-01` | ソウル · `ACTIVE` | 23.5 | 例 |
| `TEMP-02` | 釜山 · `INACTIVE` | 19.0 | いいえ |

<a id="original-85-querying-data"></a>

## サンプルデータの準備 {#prepare-example-data}

次の LOOKUP テーブルと TAG テーブルを準備します。

```sql
CREATE LOOKUP TABLE ch9_query_master (
    sensor_id VARCHAR(32) PRIMARY KEY,
    site      VARCHAR(32),
    unit      VARCHAR(16),
    status    VARCHAR(16)
);

INSERT INTO ch9_query_master VALUES ('TEMP-01', 'SEOUL', 'C', 'ACTIVE');
INSERT INTO ch9_query_master VALUES ('TEMP-02', 'BUSAN', 'C', 'INACTIVE');

CREATE TAG TABLE ch9_query_data (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO ch9_query_data VALUES ('TEMP-01', TO_DATE('2026-01-01 00:00:00'), 23.5);
INSERT INTO ch9_query_data VALUES ('TEMP-02', TO_DATE('2026-01-01 00:00:00'), 19.0);
```

<a id="query-lookup-primary-key"></a>

## PRIMARY KEY による検索 {#primary-key-lookups}

単一行の検索には`PRIMARY KEY`条件を使用します。

```sql
SELECT sensor_id, site, unit, status
FROM ch9_query_master
WHERE sensor_id = 'TEMP-01';
```

<a id="query-lookup-condition"></a>

## 一般条件による検索 {#queries-with-general-predicates}

今度は名前を指定せず設置場所と稼働状態で検索します。ソウルの `TEMP-01` が 1 件返ります。

```sql
SELECT sensor_id, site, unit
FROM ch9_query_master
WHERE site = 'SEOUL'
  AND status = 'ACTIVE';
```

頻繁に使用する一般条件列には、インデックスを追加できます。インデックスの設計と作成方法は、[インデックス](/ja/dbms/tables/lookup/index-performance/)を参照してください。

<a id="query-lookup-join"></a>

<a id="join-with-tag-and-log-tables-ref"></a>

## TAG、LOG テーブルとの JOIN {#join-with-tag-and-log-tables}

LOOKUP テーブルは、TAG または LOG テーブルの元データに説明情報を付加する用途でよく使用します。

```sql
SELECT d.name, m.site, m.unit, d.time, d.value
FROM ch9_query_data d
JOIN ch9_query_master m ON d.name = m.sensor_id
WHERE m.status = 'ACTIVE';
```

最後の結合では `TEMP-01` の場所 `SEOUL`、単位 `C`、元の時刻と値 23.5 が返ります。[LOG と LOOKUP の結合](/ja/dbms/tables/log/query-analysis/#original-85-simple-join)でもマスターテーブルにない機器は除外されます。
未登録の行も残す場合は、元データを左側に置く [LEFT JOIN の例](/ja/dbms/tables/transaction/join-relational-query/#join-design-rdb)を参照してください。

マスターテーブルの状態を変えると、過去の測定値を照会し直したときの結果も変わる場合があります。[しきい値を変更した場合](/ja/dbms/tables/lookup/patterns-scenarios/#lookup-pattern-threshold)にも同じ点を確認できます。

<a id="query-lookup-analysis-pattern"></a>

## 分析パターン {#analysis-patterns}

LOOKUP テーブルには分析の基準となる参照値を格納します。次のように元データと組み合わせる使い方に適しています。

| パターン | 説明 |
|------|------|
| コード変換 | 状態コード、アラームコード、機器タイプをラベルに変換 |
| 基準値との比較 | センサー値をしきい値テーブルと JOIN し、超過を判定 |
| グループ基準の提供 | 場所、部門、ラインなどの集計基準を提供 |
| 最新設定の反映 | 運用中に変更される設定値を検索時点で反映 |

同じ方法で、しきい値の LOOKUP テーブルと TAG の元データを JOIN し、基準値を超えたか判定できます。時間範囲が広い TAG または LOG テーブルでは、JOIN 前に時間条件で検索範囲を制限します。

```sql
DROP TABLE ch9_query_data CASCADE;
DROP TABLE ch9_query_master;
```

<a id="query-lookup-performance"></a>

## クエリ性能の基準 {#query-performance-criteria}

- 単一行検索と JOIN の基準列には、`PRIMARY KEY`またはインデックス列を使用します。
- 条件に頻繁に使う一般列には、別のインデックスを検討します。
- 大量の元データと JOIN する場合は、元テーブルの時間範囲を先に絞ります。
- LOOKUP にはマスターデータ、長期の元データは TAG または LOG に保存します。
