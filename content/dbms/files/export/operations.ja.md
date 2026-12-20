---
type: dbms
title: COPY の出力権限と一時ディスク領域
weight: 110
toc: true
description: 入力元の読み取り、出力先への書き込み、保存後の再読み込みに必要な権限と一時ディスクの空き容量を確認します。
nextstep: files/export/troubleshooting
aliases:
  - /dbms/dfe/operations/
  - /dbms-9.0/dfe/operations/
---

{{< dbms_since "v9.0.0" >}}

クエリ結果を表示できても、新しいファイルへの書き込みには別の権限が必要です。SYS は現在の DB にある既存ユーザーに、実際に使うパスだけを許可します。準備済みの文も実行のたびに権限を再確認します。

| 操作 | 入力元に必要な権限 | 出力先に必要な権限 |
|---|---|---|
| [ステージに出力](/ja/dbms/files/stage/quick-start/#export) | テーブルの SELECT または入力ステージの READ | 出力ステージの READ WRITE モードと WRITE 権限 |
| テーブルやビューの結果を出力 | SELECT | 出力先 DIRECTORY または ENDPOINT の COPY |
| ファイル形式を変換 | [入力元の READ](/ja/dbms/files/read/operations/) | 直接指定の COPY またはステージの WRITE |
| 保存済みファイルを再度読み込む | 保存したファイルの READ | なし |
| `COPY FROM FILE` でテーブルに取り込む | ファイルの READ | [対象テーブルの INSERT](/ja/dbms/files/read/operations/#load-access) |

ローカルファイルにはサーバー実行アカウントの OS 権限、リモートオブジェクトにはストレージ側の権限も必要です。

ステージの WRITE と直接パスの COPY は独立しています。どちらにも保存先での書き込み許可が必要です。

DIRECTORY は絶対パスのディレクトリと配下に適用されます。ENDPOINT は HTTPS スキーム、ホスト、実効ポート、認証情報の取得元を照合します。
既定ポートは 443 です。パス、クエリ、ホストパターンは指定できません。オブジェクトキーの制限はストレージ側で設定します。

## 必要な権限だけを付与 {#grant-only-the-required-access}

以下のスクリプトには権限の付与と取消しの両方が含まれます。`exporter` は実習用のアカウント例です。**ファイル全体を一度に実行しないでください。**

[08-privileges.sql](/assets/dbms-9.0/dfe/sql/08-privileges.sql)

必要な宛先の文だけを実行します。S3 は設定に合わせて PROFILE または USING ENVIRONMENT を選びます。HTTPS PUT ではどちらも省略します。

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;
```

## 実習で付与した権限の取り消し {#revoke-the-grants-used-in-the-exercise}

[ユーザーアカウントで出力](/ja/dbms/files/export/getting-started/#save-and-read-back-one-row)して結果を確認し、今回追加した権限を取り消す文だけを実行してください。既存の業務で使っていた権限は残します。

```sql
REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

## 一時領域とキャンセル {#temporary-storage-and-cancellation}

`READ_REMOTE_MAX_SPOOL_BYTES` は 1 文が同時に使用できる一時領域を制限します。デフォルトは 1,000,000,000,000 バイトです。`DBS_PATH` 以下のリモート READ 入力、NPY・NPZ・HDF5 の作業ファイル、HTTPS 出力を合算します。
出力先ファイルシステムの空き容量も確認します。

失敗時やキャンセル時は一時ファイルを削除し、進行中のマルチパートアップロードの中止を要求します。完了が不明な場合は再実行前にリモートオブジェクトを確認します。

[S3 へのオブジェクト保存](/ja/dbms/files/export/s3/) · [HTTPS PUT](/ja/dbms/files/export/https/) · [トラブルシューティングと対応範囲](/ja/dbms/files/export/troubleshooting/)
