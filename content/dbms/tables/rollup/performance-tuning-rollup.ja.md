---
type: dbms
title: ROLLUP の結果検証と運用コスト
weight: 110
toc: true
description: 元データと保存済みの統計で合計、件数、最小値、最大値を照合し、実際のレポートに必要な集計間隔と処理の遅れを確認します。
nextstep: tables/rollup/patterns-scenarios
aliases:
  - /dbms/tag-rollup-usage/performance-tuning-rollup/
  - /dbms-9.0/tag-rollup-usage/performance-tuning-rollup/
---

{{< dbms_since >}}

元データと ROLLUP で平均が同じでも、片方で NULL や重複行を見落としていることがあります。平均だけでは値 30 の 1 行と、30 が 2 つある区間を区別できません。
同じ名前と期間で合計、有効件数、最小値、最大値も照合してください。

下の実習では最初の分も次の分も合計は 30 です。最初の分は 2 件なので平均 15、次の分は 1 件なので平均 30 です。結果が違えば、まず[処理の遅れと結果の不一致](#distinguish-processing-lag-from-incorrect-results-ref)を切り分けてください。

<a id="tuning-rollup"></a>

## 同じ結果を確認してからコストを比較 {#verify-identical-results-before-comparing-costs}

ROLLUP の効果は、読み取る生データの行数を減らすことにあります。まずタグ、時間区間、NULL 処理、集計基準が同じ結果になることを確認し、実行時間・CPU・I/O・メモリを比較します。
小さな例の実行時間は、本番性能を保証しません。

## 比較実習 {#comparison-exercise}

```sql
CREATE TAG TABLE ch6_perf (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_perf_ru ON ch6_perf(value) INTERVAL 1 MIN;
INSERT INTO ch6_perf VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_perf VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_perf VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_perf VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_perf);
ALTER ROLLUP ch6_perf_ru FORCE;

SELECT DATE_TRUNC('minute', time) AS bucket,
       SUM(value), COUNT(value), AVG(value), MIN(value), MAX(value)
  FROM ch6_perf
 WHERE name = 'TEMP_01'
   AND time >= TO_DATE('2026-01-01 00:00:00')
   AND time < TO_DATE('2026-01-01 00:02:00')
 GROUP BY bucket ORDER BY bucket;

SELECT rollup('min', 1, time) AS bucket,
       SUM(value), COUNT(value), AVG(value), MIN(value), MAX(value)
  FROM ch6_perf
 WHERE name = 'TEMP_01'
   AND time >= TO_DATE('2026-01-01 00:00:00')
   AND time < TO_DATE('2026-01-01 00:02:00')
 GROUP BY bucket ORDER BY bucket;

EXPLAIN SELECT rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_perf WHERE name = 'TEMP_01'
 GROUP BY bucket;
```

どちらの結果も、00:00 は合計 30、件数 2、平均 15、最小値 10、最大値 20 です。00:01 は合計 30、件数 1、平均 30、最小値 30、最大値 30 です。
最後の `EXPLAIN` は集計経路の確認用です。この例では `TAG READ (MIN)` が表示され、分単位で用意した統計を読み込むことが分かります。
この文には先の 2 クエリにあった時刻条件がありません。実際のレポートと比較するときは、元データと ROLLUP のクエリで名前、時間条件、集計列を一致させてください。

## 運用負荷の測定 {#measure-production-workload}

| 項目 | 併せて記録する条件 |
|---|---|
| 入力スループット | タグ数・入力レート・行幅・同時入力クライアント数 |
| クエリ遅延 | タグ範囲・バケット・同時クエリ数・コールドまたはウォームキャッシュ |
| 集計遅延 | 階層別の gap・ジョブ状態・処理時間 |
| 保存容量 | 元データ・集計・インデックス・圧縮・レプリカ |
| 変更の影響 | WAKEUP の周期と階層の変更前後の入力コストと照会コスト |

WAKEUP を短くすると、同じバケットに部分集計がより頻繁に作成される場合があります。集計バケットを小さくすると、保存量と再集計量が増えます。両方の間隔を同じチューニング項目として扱わないでください。
単独実行だけでなく、入力と検索が同時に進む状況も測定します。

## 階層サイズの意味 {#estimate-the-hierarchy-size}

1 タグが 30 日間のすべての区間にデータを持つと仮定した論理バケット数です。

| 検索区間 | バケット数 |
|---|---:|
| 1 秒 | 2,592,000 |
| 1 分 | 43,200 |
| 1 時間 | 720 |
| 1 日 | 30 |

これは物理的な保存行数ではありません。複数の部分集計、空の区間、NULL、条件フィルターを含む実際の保存量は、サンプルのロードで測定します。最も粗い候補が常に正しい結果を作るわけでもないため、必要な解像度・origin・候補選択の制約を併せて確認してください。

日単位の結果には、適用可能な HOUR/MIN/SEC 集計を再集計します。24 HOUR ROLLUP を`rollup('day', 1, ...)`の代替保存階層として推奨しません。 [クエリ候補の規則](/ja/dbms/tables/rollup/query-syntax-rollup/)と実際の EXPLAIN を基準にしてください。

<a id="distinguish-processing-lag-from-incorrect-results-ref"></a>

## 遅延と不一致の区別 {#distinguish-processing-lag-from-incorrect-results}

gap=0 は処理位置に追いついたことを表し、元データの補正が反映済みであることを意味しません。性能比較の前に、集計の進行状況と過去の訂正状態を区別し、定義とフィルターが一致するか確認してください。
適用可能な ROLLUP がない`rollup()`クエリを、元データの性能測定に使用しないでください。

## クリーンアップ {#clean-up}

```sql
DROP ROLLUP ch6_perf_ru;
DROP TABLE ch6_perf;
```

[制御と状態](/ja/dbms/tables/rollup/ingestion-control-rollup/)、[階層設計](/ja/dbms/tables/rollup/target-tag-table-design/)、 [トラブルシューティング](/ja/dbms/troubleshooting/rollup/)を参照して次の調整を選択してください。
