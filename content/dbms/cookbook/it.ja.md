---
type: dbms
toc: true
title: "サーバー障害直前の負荷と応答時間"
weight: 3
domain: "it"
description: "応答遅延とエラー直前の負荷を比較します。"
linkTitle: "IT・インフラ"
---

{{< dbms_since "v9.0.0" >}} Standard

API_01 のリクエスト 8 件と別のエラーログ 2 件を照合します。1 行に 1 件の応答時間（ms）、HTTP 状態、CPU・メモリ・ディスク使用率（%）、受信量（MB）が入ります。

[IT・インフラ ZIP](/assets/examples/it.zip) · [sample.csv](/assets/examples/it/sample.csv) ·
[sample.json](/assets/examples/it/sample.json) · [setup.sql](/assets/examples/it/setup.sql) ·
[analysis.sql](/assets/examples/it/analysis.sql)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを確認する {#sample}

{{< sector-lab >}}

全 8 秒間で CPU の基準を 85% にすると 2 件、95% では 1 件です。HTTP 500 以上は 2 件のままで、エラー率は 25% です。
4～7 秒を選び、4 秒の 610 ms と 7 秒の 48 ms を比較します。

## テーブルとデータの準備 {#load}

`RT_HOST` の `NAME` は `API_01`、`TIME` は観測時刻、`VALUE` はCPU 使用率（%）です。

作成する表は `RT_HOST`, `RT_ERROR`, `RT_HOST_CHECK` です。`RT_HOST_CHECK` は Neo の自動化演習でのみ使います。

[クイックスタート](/ja/dbms/getting-started/quick-start/)で用意した**空の演習用 DB** で
[setup.sql](/assets/examples/it/setup.sql) を 1 回実行します。Neo で同じ DB に投入済みの場合は[検証](#verify)から始めます。
次の主テーブル定義は準備ファイルに含まれています。

[schema.sql](/assets/examples/it/schema.sql) · 主テーブル定義の抜粋

```sql
CREATE TAG TABLE RT_HOST (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    MEM_PCT DOUBLE,
    DISK_PCT DOUBLE,
    RX_MB DOUBLE,
    LATENCY_MS DOUBLE,
    HTTP_CODE INTEGER
);
```

### 結果の検証 {#verify}

[verify.sql](/assets/examples/it/verify.sql) の `API_01` の結果は **8 件** です。
HTTP 500 以上の割合（%）が **25** であることを確認します。

```sql
SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_HOST);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

結果表の時刻は UTC です。SQL ツールの[タイムゾーン](/ja/dbms/query/time-zones/)が日本標準時の場合、
最初の観測は 00:00:00 UTC と同じ瞬間の **09:00:00** と表示されます。

## エラー直前の負荷を調べる {#analyze}

[analysis.sql](/assets/examples/it/analysis.sql)

```sql
SELECT e.MESSAGE, e.VALUE AS CODE, h.VALUE AS CPU_PCT,
       h.MEM_PCT, h.DISK_PCT, h.RX_MB, h.LATENCY_MS
FROM RT_ERROR e ASOF JOIN RT_HOST h
ON e.NAME = h.NAME TOLERANCE 1s
ORDER BY e.TIME;
```

| MESSAGE | CODE | CPU_PCT | MEM_PCT | DISK_PCT | RX_MB | LATENCY_MS |
|---|---|---|---|---|---|---|
| busy | 503 | 91 | 70 | 67 | 22 | 360 |
| timeout | 504 | 96 | 72 | 67 | 24 | 610 |

ログはサーバー名、記録時刻、コード、メッセージを持ちます。`ASOF JOIN` で同一サーバーのエラー時点までの 1 秒間から最後のリクエストを選びます。
3.5 秒の 503 は CPU 91%、メモリ 70%、受信量 22 MB、応答時間 **360 ms**、4.2 秒の 504 は順に 96%、72%、24 MB、**610 ms** です。
ディスク使用率はともに 67% です。
負荷と遅延が重なった区間です。原因を特定するにはリクエスト ID とサービスログを確認します。

## サーバー別エラー率と応答時間の分布 {#detail}

[detail.sql](/assets/examples/it/detail.sql)

```sql
SELECT NAME, MAX(TIME) AS LAST_TS, LAST(TIME, VALUE) AS LAST_CPU,
       MAX(VALUE) AS MAX_CPU, COUNT(MEM_PCT) AS MEM_N, AVG(LATENCY_MS) AS MEAN_MS,
       MAX(LATENCY_MS) AS MAX_MS,
       100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS ERROR_PCT
FROM RT_HOST GROUP BY NAME ORDER BY NAME;

SELECT CASE WHEN LATENCY_MS < 100 THEN 1 WHEN LATENCY_MS < 500 THEN 2 ELSE 3 END AS BAND,
       COUNT(*) AS N FROM RT_HOST WHERE NAME = 'API_01'
GROUP BY BAND ORDER BY BAND;
```

| NAME | LAST_TS | LAST_CPU | MAX_CPU | MEM_N | MEAN_MS | MAX_MS | ERROR_PCT |
|---|---|---|---|---|---|---|---|
| API_01 | 00:00:07 | 35 | 96 | 8 | 167.875 | 610 | 25 |
| API_02 | 00:00:07 | 45 | 45 | 1 | 53.5 | 61 | 0 |

API_01 の直近の CPU は 35%、最大は 96%、平均応答時間は 167.875 ms です。100 ms 未満が 5 件、100 ms 以上 500 ms 未満が 2 件、500 ms 以上が
1 件です。
比較用の API_02 にはリクエストが 2 件、メモリの有効値が 1 件あります。`COUNT(MEM_PCT)` は NULL を除外します。エラー率の分母には `COUNT(*)` を使います。

## 次のステップ {#next}

[Neo でダッシュボードと API を作成](/ja/neo/cookbook/it/#dashboard) · [ほかの SQL 演習](/ja/dbms/cookbook/)
