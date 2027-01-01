---
type: dbms
title: "ディレクトリの作成・コピー・移動・削除"
weight: 70
toc: true
description: "空のフォルダーもコピーして RESTRICT と CASCADE を比較します。"
nextstep: stage/backup
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[バックアップ実習](/ja/dbms/stage/backup/#prepare) の B を使います。DATA と LAB_BACKUP に `trial`、`trial-copy`、`review` がないことを確認し、各文の失敗時には中止します。

## 1 階層ずつ作成する {#add}

```sql
ALTER STAGE SYS.DATA ADD DIRECTORY 'trial';
ALTER STAGE SYS.DATA ADD DIRECTORY IF NOT EXISTS 'trial/empty';
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO 'trial/sensor.csv';
```

2 文目を繰り返すとディレクトリが維持され、`MESSAGE` に省略理由が表示されます。同名のファイルがあれば失敗します。

2 文目を再実行した結果です。`SUCCESS` でも実際に変更したかは `MESSAGE` で確認します。

| OPERATION | TARGET | STATUS | MESSAGE |
|---|---|---|---|
| ADD DIRECTORY | `@SYS.DATA/trial/empty` | SUCCESS | Directory already exists |

## ツリーのコピーと移動 {#tree}

```sql
ALTER STAGE SYS.DATA COPY DIRECTORY 'trial' TO 'trial-copy';
ALTER STAGE SYS.DATA RENAME DIRECTORY 'trial-copy' TO '@SYS.LAB_BACKUP/review';
SELECT RELATIVE_PATH, ENTRY_TYPE FROM '@SYS.LAB_BACKUP/review/' ORDER BY RELATIVE_PATH;
```

| RELATIVE_PATH | ENTRY_TYPE |
|---|---|
| review/empty/ | DIRECTORY |
| review/sensor.csv | FILE |

空のフォルダーもコピーします。宛先は新しいフォルダー名です。既存フォルダーへの統合、自身の配下へのコピーや移動、別名での同一場所の指定はできません。

## 空のフォルダーとツリーの削除を比較する {#drop}

> **削除に注意**　`WRITE` だけでもパスが分かればファイルを削除できます。ファイルの変更は `ROLLBACK` で元に戻せません。

`DROP DIRECTORY 'trial'` の既定は `RESTRICT` です。中身が残っていると失敗するので先に空にします。

```sql
ALTER STAGE SYS.DATA DROP DIRECTORY 'trial/empty';
ALTER STAGE SYS.DATA DROP FILE 'trial/sensor.csv';
ALTER STAGE SYS.DATA DROP DIRECTORY IF EXISTS 'trial' RESTRICT;
```

**CASCADE** は配下のファイルも削除します。読み取りを終了し、次の一覧が実習用の項目だけであることを確認します。リンク先はたどりません。

```sql
SELECT * FROM READ('@SYS.LAB_BACKUP/review/', 'stage.recursive=true');
```

```sql
ALTER STAGE SYS.LAB_BACKUP DROP DIRECTORY 'review' CASCADE;
```

[保存先の制約](/ja/dbms/stage/storage/#changes) · [一部だけ完了した場合](/ja/dbms/stage/operations/#partial)

## 個人フォルダーを共有領域へコピーする {#personal-tree}

[Internal 実習](/ja/dbms/stage/internal/)の後片付け前に USER1 で試せます。archive に実習 CSV だけがあり snapshot がないことを確認します。REPORTS の READ 権限がある全員がコピーを読めます。

```sql
ALTER STAGE @~ COPY DIRECTORY 'archive' TO '@REPORTS/snapshot';
SELECT RELATIVE_PATH FROM '@REPORTS/snapshot/' ORDER BY RELATIVE_PATH;
```

`snapshot/part-01.csv` が今回のコピーであることを確認し、コピーと空のフォルダーだけを削除します。

```sql
ALTER STAGE REPORTS DROP FILE 'snapshot/part-01.csv';
ALTER STAGE REPORTS DROP DIRECTORY 'snapshot' RESTRICT;
```

## PUT · GET {#transfer}

[PUT](/ja/dbms/stage/transfer/) は親を作成しません。先に `ALTER STAGE @~ ADD DIRECTORY IF NOT EXISTS 'inbox';` を実行します。GET の PC 側の親も事前に作成します。S3 はキーの接頭辞を使います。
