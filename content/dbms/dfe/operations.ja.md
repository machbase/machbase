---
type: docs
title: '13.11 権限と運用'
weight: 110
toc: true
aliases:
  - /dbms-9.0/dfe/operations/
---

{{< dbms_since "v9.0.0" >}}

現在のデータベースでSYSが既存ユーザーに宛先のCOPY権限を付与します。テーブルやビューには照会権限、READ入力には別途READ権限が必要です。準備済みの文も実行のたびに権限を確認します。

DIRECTORYは絶対パスのディレクトリと配下に適用されます。
ENDPOINTはHTTPSスキーム、ホスト、実効ポート、認証情報の取得元を照合します。
既定ポートは443です。
パス、クエリ、ホストパターンは指定できません。
オブジェクトキーの制限はストレージ側で設定します。

## 必要な権限だけを付与

08は文ごとに使います。ファイル全体を実行すると、付与した権限がすぐに取り消されます。

[08-privileges.sql](/assets/dbms-9.0/dfe/sql/08-privileges.sql)

必要な宛先の文だけを実行します。S3は設定に合わせてPROFILEまたはUSING ENVIRONMENTを選びます。HTTPS PUTではどちらも省略します。

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;
```

## 実習で付与した権限の取り消し

```sql
REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

## 一時領域とキャンセル

`READ_REMOTE_MAX_SPOOL_BYTES`は1文が同時に使う一時領域を制限します（既定1,000,000,000,000バイト）。
`DBS_PATH`配下のリモートREAD入力、NPY・NPZ・HDF5作業ファイル、HTTPS出力を合算します。
宛先の空き容量も確認してください。

失敗時やキャンセル時は一時ファイルを削除し、進行中のマルチパートアップロードの中止を要求します。完了が不明な場合は再実行前にリモートオブジェクトを確認します。

[13.6 S3へのオブジェクト保存](../s3/) · [13.7 HTTPS PUT](../https/) · [13.12 トラブルシューティングと制限事項](../troubleshooting/)
