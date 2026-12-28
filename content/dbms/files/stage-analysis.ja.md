---
type: dbms
title: "ステージからセンサーレポートを作成する"
weight: 30
toc: true
description: "CSV の 3 行から平均を求め、Parquet に保存して検算します。"
nextstep: query
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[08 章のバックアップ実習の手順 1～3](/ja/dbms/stage/backup/#prepare) を終えた B で実行します。DATA の READ と、保存・検算用に REPORTS の WRITE と READ が必要です。

## 入力を確認する {#inspect}

```sql
SHOW STAGES;
SELECT RELATIVE_PATH FROM '@SYS.DATA/2026/';
```

フォルダーを指定すると一覧が返ります。`sensor.csv` まで指定すると中の行を読み取ります。先頭行を列名に使い、VALUE を倍精度で読みます。

## 照会・集計・出力・検算 {#report}

[08-analyze.sql](/assets/dbms/stage/08-analyze.sql)

```sql
SELECT NAME, VALUE
FROM READ('@SYS.DATA/2026/sensor.csv', 'header=true', 'type.VALUE=DOUBLE')
ORDER BY NAME, VALUE;

COPY (
    SELECT NAME, AVG(VALUE) AS AVG_VALUE
    FROM READ('@SYS.DATA/2026/sensor.csv',
              'header=true', 'type.VALUE=DOUBLE')
    GROUP BY NAME
) TO FILE '@SYS.REPORTS/avg.parquet' FORMAT PARQUET;

SELECT * FROM READ('@SYS.REPORTS/avg.parquet') ORDER BY NAME;
```

| NAME | 入力値 | AVG_VALUE |
|---|---|---:|
| M1 | (21.5 + 22.5) / 2 | 22.0 |
| M2 | 25.0 | 25.0 |

最初の照会は 3 行、最後は 2 行です。`avg.parquet` が既にある場合は、出力と最後の照会の両方で `avg-02.parquet` に変更してください。

[作業フォルダーを削除する](/ja/dbms/stage/backup/#cleanup) · [形式を変換する](/ja/dbms/files/export/conversion/)
