---
type: dbms
title: "ステージの運用とトラブル対処"
weight: 90
toc: true
description: "アクセス拒否、ファイル名の競合、リモート出力の状態、論理 DB 復元後の有効状態を確認します。"
nextstep: files
aliases:
  - /dbms/files/stage/operations/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

昨日まで読めたファイルを開けない場合は、**問題が発生したアカウントと論理 DB** で次を確認します。管理者では表示内容が異なることがあります。

```sql
SHOW STAGES;
SELECT OWNER_NAME, NAME, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES
WHERE OWNER_NAME = 'SYS' AND NAME = 'PLC_DATA';
```

| 確認結果 | 次の操作 |
|---|---|
| 0 行 | 現在の DB と所有者を確認し、管理者に登録と権限の確認を依頼します。 |
| `ENABLED=0` | [論理復元](#restore)を確認します。SYS でもこのステージからファイルを開けません。 |
| `CAN_READ=0` | [所有者と権限](/ja/dbms/stage/privileges/)で READ を確認します。 |
| `CAN_READ=1` | ファイル名の大文字と小文字、サーバープロセスと保存先の権限を確認します。 |

## 再実行する前に {#errors}

件数が少ない場合は[一覧の権限](/ja/dbms/stage/listing/#listing-errors)を確認します。ローカルでアクセスできない下位項目は SELECT の集計からも除外されます。`DESC '@SYS.PLC_DATA/'` が成功しても SELECT で実際のアクセスを確認します。

| エラーまたは症状 | 確認と対処 |
|---|---|
| `ACCESS_DENIED` | モード、権限、保存先へのアクセス、登録範囲外のパスやリンクを確認します。 |
| `UNSUPPORTED_OPERATION` | HTTP(S)・FTP(S)・TFTP では一覧を取得せず、既知の相対パスから読み取ります。 |
| `DESTINATION_EXISTS` | 既存ファイルは保持されています。新しい名前を指定します。`MODE REPLACE` は使用できません。 |
| `STAGE_CHANGED` | ステージまたは権限の付与先が変わりました。定義とアカウントを確認し、以前のハンドルを閉じて SQL を再準備します。 |
| `Resource busy` | 使用中のカーソルを閉じ、依存するビューを先に変更します。 |
| `COMPLETION_UNKNOWN` | 保存先で出力の有無と内容を確認します。完了状態が分かるまで再送しません。 |

共有ビューの DESCRIBE が返す SQL や [LeRobot のメディア参照](/ja/dbms/files/read/formats/lerobot/#example-5)を再利用するときは `@SYS.PLC_DATA/…` のように元の所有者を残します。省略すると同名の別ステージを読む場合があります。

### 同じ名前で登録し直した場合 {#prepare-again}

アプリケーションが SQL を準備した後に管理者がステージを削除し、同名で作成し直すと ID が変わります。READ を再付与しても、古い文は `ACCESS_DENIED` または `STAGE_CHANGED` で失敗する場合があります。現在の所有者と権限を確認し、以前の文ハンドルを閉じて新たに準備します。

## 再起動と論理復元 {#restore}

再起動後も登録と権限は維持されます。外部ファイルとプロファイルのキーは DB バックアップに含まれないため、別に管理します。

| 操作 | 外部ファイルへのアクセス |
|---|---|
| 別の論理 DB に通常復元 | 無効。`REPLACE` だけを追加しても無効 |
| `INCLUDING STAGES` で復元 | 復元時に有効化。必要なプロファイルが読めない場合は復元失敗 |
| `MOUNT DATABASE` | ステージのファイルにアクセス不可 |

SYS で、復元先サーバー上の各パスが意図した保存先を指すこと、プロファイルとアカウントが正しいことを確認します。次は既存のバックアップを**新しい DB** に復元する例です。

```sql
RESTORE DATABASE FACTORY_COPY FROM DISK = '/backup/factory'
    INCLUDING STAGES;
USE FACTORY_COPY;
SELECT OWNER_NAME, NAME, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES ORDER BY OWNER_NAME, NAME;
```

プロファイルの再配置やモード変更では自動的に有効になりません。確認後に [INCLUDING STAGES で復元し直す](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#restore)か、別の有効なステージを登録します。

## 移動が一部だけ成功した場合 {#partial}

変更は実行時に 1 回行われ、準備・記述・結果取得では繰り返しません。現在のトランザクションをコミットせず、ロールバックでも元に戻せません。

DATA から LAB_BACKUP へ移動中にコピーが完了し、元を削除できなかった場合を考えます。

```sql
ALTER STAGE SYS.DATA RENAME DIRECTORY 'incoming' TO '@SYS.LAB_BACKUP/archive';
```

1. `PARTIAL_SUCCESS` なら再試行を止め、`MESSAGE` の完了件数、失敗パス、原因を記録します。切断時はサーバーログを確認します。
2. 両方の相対パスとサイズを比較します。実際の内容と元の変更有無も確認します。
3. 不足分だけを新しい宛先へコピーします。宛先が完全で元に変更がない場合だけ、残った元を個別に削除します。

```sql
SELECT RELATIVE_PATH, SIZE_BYTES FROM READ('@SYS.DATA/', 'stage.recursive=true')
WHERE RELATIVE_PATH LIKE 'incoming/%' ORDER BY RELATIVE_PATH;
SELECT RELATIVE_PATH, SIZE_BYTES FROM READ('@SYS.LAB_BACKUP/', 'stage.recursive=true')
WHERE RELATIVE_PATH LIKE 'archive/%' ORDER BY RELATIVE_PATH;
```

ファイルシステム間ではコピーを検証してから元を削除します。カスタム S3 エンドポイントからの移動は条件付き削除を保証できないため、元を保持して部分成功を返します。

LAB_BACKUP に `archive/` があり、宛先で `b.csv` だけが欠けていれば、その 1 件だけをコピーします。既存の `a.csv` はそのままにします。

```sql
ALTER STAGE SYS.DATA COPY FILE 'incoming/b.csv' TO '@SYS.LAB_BACKUP/archive/b.csv';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.LAB_BACKUP/archive/' ORDER BY RELATIVE_PATH;
```

## 使用中のファイルとルートの確認 {#busy}

- `Resource busy` — カーソルを閉じ、依存ビューを確認してから改名・登録解除を再試行します。`IF EXISTS` でも検査は残ります。
- `SOURCE_CHANGED` — Linux ローカルでは別セッションの読み取り中にも CASCADE が成功し、次の取得で失敗し得ます。先に読み取りを終了します。
- `IO_ERROR` — OS でルートを削除しても登録と権限は残り、DB は再作成しません。パスの再利用で従来の利用者に新しいファイルが公開されることがあります。
