---
type: dbms
title: "オフライン全体復元"
weight: 150
toc: true
description: "別のホームで machadmin を使って復旧"
nextstep: backup/transfer
---

{{< dbms_since "v9.0.0" >}} Standard Edition

既定 DB で名前を省略して作成したインスタンス専用です。完全・増分・期間から時点を選びます。元サーバーで未使用のパスを使います。

[06-instance.sql](/assets/dbms/backup/06-instance.sql)

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE AFTER '/backup/server/full' INTO DISK = '/backup/server/inc1';
VERIFY BACKUP '/backup/server/inc1';
```

> **復旧用ホームを原本から分離します。** 対象サーバーを停止し物理 DB は未作成にします。外部パス、容量、ポート、MACHBASE_HOME を確認し、削除・回収・ポリシーを止めます。

```bash
"$MACHBASE_HOME/bin/machadmin" -r /backup/server/inc1 &&
  "$MACHBASE_HOME/bin/machadmin" -u
```

S3 のインスタンスなら代わりに下記を使います。オフラインではステージを解決できません。machadmin 実行者に[実 URI、リージョン、認証](/ja/dbms/backup/s3/)を設定します。

[VAULT 登録](/ja/dbms/backup/stage/)後に元サーバーで実行します。SALES 実習とは別の接頭辞です。

[12-instance-s3.sql](/assets/dbms/backup/12-instance-s3.sql)

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO S3 = '@SYS.VAULT/server/full';
BACKUP DATABASE AFTER '@SYS.VAULT/server/full' INTO S3 = '@SYS.VAULT/server/inc1';
VERIFY BACKUP '@SYS.VAULT/server/inc1';
```

復元用ホームで実行します。

```bash
"$MACHBASE_HOME/bin/machadmin" -r s3://my-bucket/archives/server/inc1 &&
  "$MACHBASE_HOME/bin/machadmin" -u
```

起動後にデータ、利用者、権限、書き込み、再起動を確認し[ファイル再搬入](/ja/dbms/stage/restore/#verify)と External の再登録を行います。復元ポリシーは新しい ID で無効です。保存先確認後に有効化し、ステージ ID が変わった場合は再作成します。
