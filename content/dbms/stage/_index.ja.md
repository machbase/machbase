---
type: dbms
title: ファイルの共有と管理 · STAGE
weight: 80
toc: true
description: 保存先を共有し、ファイルとフォルダーの一覧取得、コピー、移動、削除を行います。
nextstep: stage/first
aliases:
  - /dbms/files/stage/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

**ステージ**（STAGE）は、ファイルの保存場所とアクセス権を名前で管理するデータベースオブジェクトです。サーバーのディレクトリや S3 のアドレスを知らなくても、共有された名前と相対パスでファイルを開けます。

管理者がサーバーの `/data/reports` を `SYS.REPORTS` として登録すると、分析担当者は `@SYS.REPORTS/2026/result.csv` でレポートを開けます。サーバーは権限を確認し、登録先の配下でファイルを探します。

{{< dbms-path "External ステージのパス解決" "@SYS.REPORTS" "READ を確認" "/data/reports" "2026/result.csv" >}}

CSV をステージに送ると 1 つのファイルとして残ります。中の測定値は `READ()` で直接照会でき、テーブルの行として保存するには `COPY … FROM FILE` で取り込みます。

## 個人ファイルと共有ファイルの置き場所 {#locations}

[最初の CSV を個人領域に保存](/ja/dbms/stage/first/)し、共有するファイルだけ名前付きステージにコピーします。既存のサーバーフォルダーや S3 の接続は SYS が登録します。

| ステージ | パス | 作成と既定モード | 共有 |
|---|---|---|---|
| [USER](/ja/dbms/stage/personal/) | `@~/a.csv` | アカウントごとに自動提供 | 本人のみ |
| [Internal](/ja/dbms/stage/internal/) | `@REPORTS/a.csv` | 一般利用者 · READ WRITE | 可 |
| [External](/ja/dbms/stage/manage/) | `@SYS.IMPORTS/a.csv` | SYS が LOCATION を指定 · READ ONLY | 可 |

**名前と権限はインスタンス全体で共通です。** `USE` で切り替えても同じファイルが見えます。読み取り専用 DB でもステージのモードと権限に応じてファイルを変更できます。テーブルへの取り込みには書き込み可能な DB が必要です。

> **DB バックアップにファイルは含まれません。** [全体復元前の保管方法](/ja/dbms/stage/restore/)を確認してください。

## ファイルとデータの移動 {#directions}

| 転送方向 | 方法 |
|---|---|
| PC → STAGE | [PUT](/ja/dbms/reference/command-line-tools/machsql/#put) |
| STAGE → PC | [GET](/ja/dbms/reference/command-line-tools/machsql/#get) |
| DB サーバー ↔ ステージ、ステージ間 | [ALTER STAGE … COPY FILE](/ja/dbms/stage/file-actions/) |
| ファイル → テーブル | [VALIDATE COPY → COPY FROM FILE](/ja/dbms/stage/transfer/#load) |

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [CSV を送り Parquet を取得](/ja/dbms/cookbook/stage-transfer/) · [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/)

{{< dbms-figure "stage" >}}

## 共有されたファイルを開く {#shared}

読み取り権限を付与されたら、`SHOW STAGES` で所有者と名前を確認します。次は SYS が共有した PLC_DATA の例です。登録から試す場合は[External センサー実習](/ja/dbms/stage/quick-start/)に進みます。

```sql
SHOW STAGES;
SELECT * FROM '@SYS.PLC_DATA/' ORDER BY ENTRY_TYPE, RELATIVE_PATH;
SELECT * FROM READ('@SYS.PLC_DATA/part-01.csv', 'header=true') LIMIT 5;
```

`RELATIVE_PATH` を `@SYS.PLC_DATA/` の後に付けます。HTTP(S)・FTP(S)・TFTP では既知のファイル名で読みます。[一覧の実習](/ja/dbms/stage/listing/#explorer)

## パスの読み方 {#path}

{{< dbms-stage-path "SYS" "PLC_DATA" "2026/12/part-01.csv" >}}

先頭の `@` はステージ名を使う指定です。基準の場所が `/data/factory/plc` なら、サーバーは `/data/factory/plc/2026/12/part-01.csv` を開きます。ファイル名の大文字と小文字はそのまま指定します。

ANALYST が `@PLC_DATA/…` と書くと **ANALYST 所有**のステージを探します。SYS が所有する場合は `@SYS.PLC_DATA/…` と明記してください。

## ファイルとテーブルに残るデータ {#lifecycle}

| 操作 | 保存される内容 |
|---|---|
| `CREATE STAGE` | 場所と設定を登録します。ファイルの転送や行の追加は行いません。 |
| `READ()` | 照会結果を返します。翌日の新しいファイルも同じステージから読めます。 |
| `COPY … FROM FILE` | 行をテーブルに保存します。その後のファイル変更は既存の行に自動反映されません。 |
| `COPY … TO FILE` | 照会結果を新しいファイルに保存します。 |
| `ALTER STAGE … COPY FILE` | 同じ内容のコピーを作成します。 |
| `ALTER STAGE … DROP FILE` | 保存先の実ファイルを削除します。 |
| `DROP STAGE` | External は登録と権限だけを削除。Internal は空が条件で CASCADE は中身も削除します。 |

## 目的別のガイド {#guides}

{{< dbms-cards >}}
stage/first|最初の CSV|個人領域で作成
stage/transfer|PC からの転送|38 バイトの CSV で PUT と GET を実行
stage/internal|共有|2 アカウントで権限付与と取り消し
stage/manage|External 登録|所有者の指定と場所の変更
stage/storage|保存先|ローカル、NAS、S3 など
stage/quick-start|センサー実習|CSV 共有と Parquet 出力
stage/listing|一覧取得|SELECT で探索・検索・集計
stage/privileges|アクセス権|実効権限の確認と書き込みの一時停止
stage/file-actions|ファイル操作|コピーを別のステージに移動
stage/directory-actions|ディレクトリ操作|RESTRICT と CASCADE の違い
stage/backup|取り込みとバックアップ|09 章の CSV を準備
stage/sdk|アプリからの転送|ファイル・ストリーム・チャンク
stage/usage|容量と上限|上限超過の解決
stage/restore|バックアップと復元|別途保管するファイル
stage/transfer-errors|転送エラー|応答消失・中断・互換性
stage/operations|運用とトラブル対処|再試行の判断と復元後の確認
{{< /dbms-cards >}}

[STAGE の SQL 構文と構文図](/ja/dbms/sql/syntax/stage-syntax/)
