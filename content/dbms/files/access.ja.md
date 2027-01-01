---
type: dbms
title: ファイルパスとステージの選択
weight: 5
toc: true
description: "ローカルパス、リモート URI、共有ステージから選びます。"
nextstep: files/read
---

{{< dbms_since "v9.0.0" >}} Standard Edition

ファイルを開くのは DB サーバーです。パスや URI に直接アクセスできればステージの登録は不要です。

| 場所 | READ の入力 | COPY TO FILE の出力 |
|---|---|---|
| Local / NAS | READ ON DIRECTORY | COPY ON DIRECTORY |
| HTTPS / S3 | READ ON ENDPOINT | COPY ON ENDPOINT |
| [USER](/ja/dbms/stage/personal/) | `@~/a.csv` | `@~/b.csv` |
| [Internal](/ja/dbms/stage/internal/) | `@REPORTS/a.csv` · READ | `@REPORTS/b.csv` · WRITE |
| [External](/ja/dbms/stage/manage/) | `@SYS.DATA/a.csv` · READ | `@SYS.REPORTS/b.csv` · WRITE |

## サーバーパスで始める {#local}

[CSV 実習](/ja/dbms/files/read/getting-started/) のデータを使います。5 行の合計は 150 です。

```sql
SELECT COUNT(*) AS N, SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv');
```

## リモート URI {#remote}

例の URL を実際の[リモートファイル](/ja/dbms/files/read/remote-read/)に変更します。DB 権限に加えてサーバーからの通信と保存先の認証を確認してください。

```sql
SELECT * FROM READ('https://example.com/sensor.csv', 'header=true') LIMIT 5;
```

## 共有名で読み書きする {#shared}

[08 章の実習](/ja/dbms/stage/backup/#backup) の B は所有者 SYS を指定します。`@DATA` では B が所有する名前を探します。

```sql
SHOW STAGES;
SELECT RELATIVE_PATH FROM '@SYS.DATA/2026/' ORDER BY RELATIVE_PATH LIMIT 10;
SELECT * FROM READ('@SYS.DATA/2026/sensor.csv', 'header=true');
COPY (
    SELECT NAME, VALUE FROM READ('@SYS.DATA/2026/sensor.csv', 'header=true')
    WHERE NAME = 'M1'
) TO FILE '@SYS.REPORTS/m1.parquet' FORMAT PARQUET;
SELECT COUNT(*) FROM READ('@SYS.REPORTS/m1.parquet');
```

COUNT は 2 です。再実行時は出力名を 2 か所とも変更します。入力と出力には異なる種類の場所も使えます。

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` は [machsql の PUT・GET](/ja/dbms/reference/command-line-tools/machsql/#transfer-paths) では**クライアント**、[ALTER STAGE … COPY FILE](/ja/dbms/stage/file-actions/#paths) では **DB サーバー**のパスです。

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/)
