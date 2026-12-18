---
type: dbms-v2
toc: true
title: 建物の電力量の二重計上を防ぐ
weight: 150
description: 2 台の設備がメーター M5 を共有する建物で、1 日の使用量を求めます。設備の探索とメーターの集計を 1 つの SQL 文にまとめます。
nextstep: cookbook/validate-csv
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

[建物と設備の実習](/ja/dbms-v2/tables/tag/patterns-scenarios/#building-sensors)で同じデータを作成済みなら内容を確認し、準備 SQL は省略してください。初回だけ[建物 4 の階層と測定値を準備](/assets/dbms-v2/cookbook/building-setup.sql)します。`BIM_NODE` は TRANSACTION テーブル、`BIM_USAGE` は TAG テーブルです。`WITH RECURSIVE` から最後の SELECT までを 1 文で実行します。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/building.sql)

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT COUNT(*) AS samples, SUM(d.value) AS total_value
FROM BIM_USAGE d
WHERE d.name IN (SELECT sensor FROM tree WHERE sensor IS NOT NULL)
  AND d.time >= TO_DATE('2026-01-01')
  AND d.time < TO_DATE('2026-01-02');
```

## 結果の解釈 {#reading-the-result}

| 集計範囲 | 測定件数 | 合計 |
|---|---:|---:|
| **今回の SQL の結果 1 行**・重複を除いたメーター | 2 | 11 |
| 比較用・設備別の 2 行を合算した場合 | 4 | 22 |

M5 の区間使用量 2 と 9 を 1 回ずつ足すと 11 です。設備 5 と 7 の報告にはそれぞれ 11 と表示できますが、再び合算すると共有メーターを二重計上します。建物外の M9 は含めません。

{{< v2-lab "hierarchy" "共有メーターの集計方法を比較する" "" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

測定値がない M6 も残す場合は、先に名前の重複を除き、LEFT JOIN の ON に期間条件を指定します。観測数は COUNT(d.name) で数えます。

[アラーム履歴と設備状態の結合](/ja/dbms-v2/tables/tag/patterns-scenarios/#building-sensors)

同じデータを使う実習を終えたら[建物の実習テーブルを削除](/assets/dbms-v2/cookbook/building-cleanup.sql)してください。
