---
type: docs
title: '13.7 HTTPS PUT'
weight: 70
toc: true
aliases:
  - /dbms-8.9/dfe/https/
---

{{< dbms_since "v8.9.0" >}}

PUT本文を保存するサーバーの最終HTTPS URLを使用します。
例のURLをアップロード先に変更し、`dfe_events`を用意します。
PROFILEやUSING ENVIRONMENTを付けずに接続先にCOPY権限を付与します。

[13.9 テーブルデータの抽出と分析結果の保存](../table-export/) · [13.11 権限と運用](../operations/) · [07-https.sql](/assets/dbms-8.9/dfe/sql/07-https.sql)

```sql
COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 'https://upload.example/archive/events.jsonl'
FORMAT JSONL MODE CREATE;
```

CREATEは`If-None-Match: *`を送ります。
受信側がこの条件を守る場合に既存ファイルが保護されます。
REPLACEは無条件PUTです。
署名付きURLのメソッド、期限、署名対象ヘッダーとモードの整合性を確認します。

`DBS_PATH`でファイルを完成させてからContent-Length付きで送信します。
証明書とホスト名を検証し、リダイレクトには従いません。
HTTP 200、201、204が成功です。
プライベートCAはサーバーのPEMバンドルをREAD_REMOTE_CA_FILEで指定します。

[13.12 トラブルシューティングと制限事項](../troubleshooting/)
