---
type: dbms-v2
toc: true
title: リモートの Parquet 2 ファイルを一度に集計する
weight: 180
description: 午前と午後に分けた収集ファイルをテーブルに取り込まずにまとめます。例では同じ構造の 2 ファイルを使います。
nextstep: cookbook/mcap-image
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

[リモートファイル実習の準備](/ja/dbms-v2/files/read/remote-read/#setup)で HTTPS サーバーと CA ファイルを用意します。以下は例示用ポートで実行した場合です。自動割り当てを使った場合は、実際のポートとサーバー上の CA パスに変更してください。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/remote-files.sql)

```sql
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ('https://127.0.0.1:18443/multi-1.parquet',
          'https://127.0.0.1:18443/multi-2.parquet',
          'format=parquet',
          'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem');
```

## 結果の解釈 {#reading-the-result}

| ファイル数 | 総行数 | episode_index の合計 |
|---:|---:|---:|
| 2 | 24,000 | 287,988,000 |

同じスキーマの 2 ファイルを 1 つのリストに指定します。一方の結果しか得られない場合は、指定したパスの一覧と個別の行数を確認してください。

## 自分のデータに適用するには {#apply-this-to-your-data}

HTTP と HTTPS のようにプロトコルが異なる場合や、ファイル別にオプションが違う場合は、個別の SELECT を UNION ALL でつなぎます。別パスの重複ファイルは別途除いてください。

[複数の HTTPS アドレスをまとめて読む例](/ja/dbms-v2/files/read/remote-read/#https-union)と比較します。実習後は[準備手順の最後の案内](/ja/dbms-v2/files/read/remote-read/#setup)に従い、この実習のために自分で起動した専用 DB とファイルサービスだけを終了します。
