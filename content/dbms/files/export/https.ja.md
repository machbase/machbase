---
type: dbms
title: HTTPS PUT でファイルをアップロードする
weight: 70
toc: true
description: クエリ結果を HTTPS のアップロード先に送り、条件付き作成と再試行の判断基準を確認します。
nextstep: files/export/troubleshooting
aliases:
  - /dbms/dfe/https/
  - /dbms-9.0/dfe/https/
---

{{< dbms_since "v9.0.0" >}}

レポートシステムが HTTPS PUT でファイルを受信する場合に使います。サンプルのアドレスを、実際に PUT の本文を保存する**最終 URL** に変更してください。
対象は[機器別の出力実習](/ja/dbms/files/export/table-export/)で作成した `dfe_events` です。

{{< dbms-path "HTTPS への出力" "SELECT の結果" "DBS_PATH でファイル作成" "HTTPS PUT" "応答と保存結果を確認" >}}

`PROFILE` と `USING ENVIRONMENT` を指定せず、実際の接続先に対して COPY 権限を付与します。受信サーバーが対応する要求方式、証明書、既存ファイルがある場合の動作も確認します。

[テーブルデータの抽出と分析結果の保存](/ja/dbms/files/export/table-export/) · [権限と運用](/ja/dbms/files/export/operations/) · [07-https.sql](/assets/dbms-9.0/dfe/sql/07-https.sql)

## 時刻順の 3 行を JSONL で送信する {#upload-three-rows-in-time-order-as-jsonl}

```sql
COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 'https://upload.example/archive/events.jsonl'
FORMAT JSONL MODE CREATE;
```

この例では機器 A の観測 2 件と機器 B の 1 件を時刻順に送信します。受信ファイルに JSON オブジェクトが 3 行あり、最後の測定値が 0 であることを確認します。

## アップロードの応答と再試行 {#upload-responses-and-retries}

CREATE は `If-None-Match: *` を送信します。受信サーバーがこの条件を守る場合のみ既存ファイルが保護されます。REPLACE は無条件の PUT を送信します。
署名付き URL の PUT メソッド、有効期限、署名対象のヘッダーが指定モードと一致しているか確認します。

`DBS_PATH` 配下でファイルを完成させ、Content-Length を付けて送信します。証明書とホスト名を検証し、リダイレクトは追跡しません。
HTTP 200、201、204 が成功です。プライベート CA を使う場合は `READ_REMOTE_CA_FILE` にサーバー側 PEM バンドルのパスを指定します。

応答を受け取る前に接続が切れた場合は、まず[保存先の状態](/ja/dbms/files/export/troubleshooting/#remote-completion)を確認してください。
平文の HTTP や FTP 系の URL は `COPY TO FILE` のリモート出力先には指定できません。
