---
type: dbms
title: "保存先別の接続方法"
weight: 30
toc: true
description: "サーバーのディレクトリ、NAS、S3、リモート URL にステージを登録し、利用できる操作を確認します。"
nextstep: files/stage/listing
---

{{< dbms_since "v9.0.0" >}} Standard Edition

ファイルを開くのは **DB サーバー**です。サーバーから見えるパス、または接続可能な基準 URL を登録します。以下は SYS で実行し、場所とプロファイル名は環境に合わせて変更してください。

| 保存先 | 照会 | LIST | 新規作成 |
|---|:---:|:---:|:---:|
| サーバーディレクトリ・`file://` | 可 | 可 | 可 |
| サーバーにマウントした NAS | 可 | 可 | 可 |
| S3・S3 互換ストレージ | 可 | 一覧権限が必要 | 条件付き |
| HTTP・HTTPS | 指定したファイル | 不可 | 不可 |
| FTP・FTPS・TFTP | 指定したファイル | 不可 | 不可 |

新規作成には保存先への書き込み権限、`READ WRITE` モード、利用者の [WRITE 権限](/ja/dbms/files/stage/privileges/#actions)が必要です。

## サーバーディレクトリと NAS {#local}

既存のディレクトリを絶対パスで指定します。NAS は先にサーバーにマウントしてください。次の例は別々の場所を登録します。

```sql
CREATE STAGE RAW_FILES LOCATION 'file:///data/factory/plc';
CREATE STAGE ARCHIVE LOCATION '/mnt/nas/archive' READ WRITE;
LIST STAGE SYS.RAW_FILES LIMIT 10;
```

出力先の親ディレクトリは事前に作成します。登録範囲外のパスやシンボリックリンクは使用できません。

## S3 と互換ストレージ {#s3}

[サーバーで準備したプロファイル](/ja/dbms/files/read/remote-read/s3/)の名前を登録します。アクセスキーは SQL に書きません。照会時に登録済みのプロファイルや接続設定は変更できません。

```sql
CREATE STAGE LAKE LOCATION 's3://factory-data/production/'
    PROFILE 'factory-reader';

SELECT * FROM READ('@SYS.LAKE/2026/12/20.parquet',
                   'format=parquet') LIMIT 10;
```

上の照会は 1 つのオブジェクトを開きます。次の 2 文ではキーの一覧と、プレフィックス配下の Parquet の合計行数を取得します。単一のオブジェクトが読めても一覧権限がないと両方とも失敗することがあります。

```sql
LIST STAGE SYS.LAKE PREFIX '2026/12/' LIMIT 20;

SELECT COUNT(*) FROM READ('@SYS.LAKE/2026/12/',
                          'format=parquet', 'source.mode=prefix');
```

S3 への出力には HTTPS、書き込み可能なプロファイル、条件付き新規作成に対応する保存先が必要です。[S3 への直接出力](/ja/dbms/files/export/s3/)で使える `MODE REPLACE` や `target.s3.profile` の上書き指定はステージ出力では使えません。

## HTTP(S)・FTP(S)・TFTP {#remote}

リモートの基準 URL は末尾を `/` にします。ログイン情報、クエリ文字列、`#` で始まるフラグメントは含められません。既知のファイルの相対パスを指定して照会します。

```sql
CREATE STAGE FEED LOCATION 'https://files.example.com/plc/';
SELECT * FROM READ('@SYS.FEED/part-01.csv', 'header=true') LIMIT 5;
```

この例では `LIST STAGE SYS.FEED` は `UNSUPPORTED_OPERATION` を返します。HTTPS PUT で送信する場合は [HTTPS への直接出力](/ja/dbms/files/export/https/)の権限と接続設定を確認してください。

[FTP の接続方式](/ja/dbms/files/read/remote-read/ftp-tftp/) · [登録解除](/ja/dbms/files/stage/manage/#move)
