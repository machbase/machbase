---
type: dbms
title: ファイルの共有と管理 · STAGE
weight: 80
toc: true
description: 保存先を共有し、ファイルとフォルダーの一覧取得、コピー、移動、削除を行います。
nextstep: stage/quick-start
aliases:
  - /dbms/files/stage/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

装置が毎日 CSV を作成します。分析担当者がファイルの到着のたびに管理者に保存先を確認せずに済む方法はあるでしょうか。

**ステージ**（STAGE）は、ファイルの場所とアクセス権を管理する DB オブジェクトです。
管理者はサーバーのディレクトリやリモートの保存先に名前を付け、ファイルを読み取ったり新しく作成したりできる利用者を指定します。

[08 章で取り込みとバックアップ](/ja/dbms/stage/backup/)を行い、同じ CSV を[09 章で照会・出力](/ja/dbms/files/stage-analysis/)します。共有済みなら次の例から始められます。

{{< dbms-figure "stage" >}}

## 共有されたファイルを開く {#shared}

読み取り権限を付与されたら、`SHOW STAGES` で所有者と名前を確認します。次は SYS が共有した PLC_DATA の例です。登録から試す場合は[初めてのステージ実習](/ja/dbms/stage/quick-start/)に進みます。

```sql
SHOW STAGES;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 10;
SELECT * FROM '@SYS.PLC_DATA/' ORDER BY ENTRY_TYPE, RELATIVE_PATH;
SELECT * FROM READ('@SYS.PLC_DATA/part-01.csv', 'header=true') LIMIT 5;
```

`LIST STAGE` または `SELECT` の `RELATIVE_PATH` を `@SYS.PLC_DATA/` の後ろに付けます。HTTP(S)・FTP(S)・TFTP では管理者に相対パスを確認し、ファイルを直接照会します。

`LIST STAGE` でファイルを探すか、`SELECT` でフォルダーを選択できます。[ファイル一覧の操作](/ja/dbms/stage/listing/#explorer)で試せます。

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
| `DROP STAGE` | 登録と付与済みの権限を削除します。元のファイル、出力ファイル、取り込み済みの行は残ります。 |

## 目的別のガイド {#guides}

{{< dbms-cards >}}
stage/quick-start|初めてのステージ実習|測定値 3 行を分析し、平均 2 行を出力
stage/manage|作成と管理|所有者の指定、名前の変更、登録解除
stage/storage|保存先への接続|ローカル、NAS、S3、リモートサーバーの比較
stage/listing|ファイル一覧の操作|LIST STAGE と SELECT の比較、フォルダー探索とパターン検索
stage/privileges|アクセス権|実効権限の確認と書き込みの一時停止
stage/file-actions|ファイル操作|コピーを別のステージに移動
stage/directory-actions|ディレクトリ操作|RESTRICT と CASCADE の違い
stage/backup|取り込みとバックアップ|09 章の CSV を準備
stage/operations|運用とトラブル対処|再試行の判断と復元後の確認
{{< /dbms-cards >}}

[STAGE の SQL 構文と構文図](/ja/dbms/sql/syntax/stage-syntax/)
