---
type: dbms
title: TRANSACTION のバックアップをマウントして復元を確認する
weight: 120
toc: true
description: 運用側の 99.00 とバックアップの 10.25 を照合し、復元後の制約、インデックス、自動採番を確認します。
nextstep: tables/transaction/constraints-errors-troubleshooting
aliases:
  - /dbms/rdb-table-usage/backup-restore-mount/
  - /dbms-9.0/rdb-table-usage/backup-restore-mount/
---

{{< dbms_since "v8.7.0" >}}

同じ注文を照会しても、一方は 10.25、もう一方は 99.00 です。バックアップ作成後に稼働中の値を意図的に変更すると、どちらがバックアップ時点の値を読んでいるか分かります。

| 確認する作業 | 方法 |
|---|---|
| バックアップファイルを保管 | 完成した `backup.manifest` と増分バックアップの親をすべて保管 |
| 稼働中に過去の値を確認 | [読み取り専用マウント](#backup-rdb)でバックアップと稼働中の値を個別に照会 |
| 別のサーバーで復旧できるか検証 | DB をまだ作成していない復元先のサーバーを停止し、`machadmin -r` でオフライン復元 |
| 復元結果の確認 | [主キー、一意インデックス、自動採番](#verify-the-restored-data-ref)まで確認 |

<a id="support-scope-backup-rdb"></a>

<a id="backup-and-restore-support-ref"></a>

<a id="backup-and-restore-support-ref-2"></a>

## バックアップと復元の対応範囲 {#backup-and-restore-support}

| 操作 | TRANSACTION に関する基準 |
|---|---|
| BACKUP DATABASE | 対象範囲の永続的な TRANSACTION データを含む |
| BACKUP TABLE | 指定テーブルと必要なメタデータをバックアップ |
| 増分バックアップ | TRANSACTION ストレージは、その時点の全体スナップショットとして含まれる |
| MOUNT DATABASE | バックアップを読み取り専用で検索 |
| オフラインでのインスタンスの復元 | サーバーを停止し machadmin -r を使用 |
| オンラインでの論理データベースの復元 | サポートされる論理バックアップを RESTORE DATABASE で復元 |

増分バックアップの TRANSACTION データを、変更行だけの差分として見積もらないでください。内部ファイルの直接コピーではなく、サポートされるバックアップコマンドを使用する必要があります。
TRANSACTION を含むバックアップを、Cluster で使用するための迂回手段にすることもできません。

<a id="backup-rdb"></a>
<a id="design-backup-mount-rdb"></a>

<a id="backup-and-mount-validation-ref"></a>

## バックアップとマウントの検証 {#backup-and-mount-validation}

この実習は、検証用 Standard 環境の SYS アカウントを対象にします。バックアップ・マウント権限と、サーバーファイルへのアクセス権限が必要です。
パスはサーバー上の例であり、実行するたびに存在しない新しいパスに変更してください。親ディレクトリと空き容量を確認し、パスを再使用するために既存のバックアップを削除しないでください。

```sql
CREATE TRANSACTION TABLE ch8_backup (
    id     LONG PRIMARY KEY,
    code   VARCHAR(32) NOT NULL,
    amount DECIMAL(18,2)
);
CREATE UNIQUE INDEX ch8_backup_code ON ch8_backup(code);
INSERT INTO ch8_backup VALUES (1, 'A', 10.25);
INSERT INTO ch8_backup VALUES (2, 'B', 20.50);

BACKUP TABLE ch8_backup INTO DISK = '/backup/ch8_table_20260907_a';
```

最初にバックアップが完了したか確認してください。**バックアップに成功してから**元の 1 番の金額を 99.00 に変更します。マウントには上のバックアップで実際に使ったパスをそのまま指定してください。

```sql
UPDATE ch8_backup SET amount = 99.00 WHERE id = 1;
MOUNT DATABASE '/backup/ch8_table_20260907_a' TO ch8_bak;
```

マウントに成功したら次の 2 クエリを順に実行します。`ERR-02839` で `CH8_BAK` が見つからないと表示されたら、マウントの成否と別名を照合してください。
接頭辞を外すと稼働中のデータだけを読むことになります。

```sql
SELECT id, code, amount FROM ch8_bak.SYS.ch8_backup ORDER BY id;
SELECT id, code, amount FROM ch8_backup ORDER BY id;
```

バックアップ側は 10.25 と 20.50、稼働中のデータは 99.00 と 20.50 です。マウント先の照会には `マウント別名.所有者.テーブル名` の 3 部構成の名前を使います。
別の所有者アカウントで実習した場合は SYS も実際の所有者に置き換えてください。

`SELECT ... FROM ch8_backup`だけを実行しないよう注意してください。これはマウントしたバックアップの検証ではなく、現在の接続の本番テーブルを検索します。
バックアップに含めなかった他のテーブルも存在するはずだと期待しないでください。

マウントは読み取り専用であり、UPDATE・DDL を行う復旧環境ではありません。検証を終え、開いているカーソルを閉じてからマウントを解除します。

```sql
UMOUNT DATABASE ch8_bak;
DROP TABLE ch8_backup;
```

このクリーンアップは、実習テーブルとマウントだけを削除します。バックアップディレクトリは残るため、以後の保持ポリシーに従って別途管理してください。

<a id="verify-the-restored-data-ref"></a>

## 復元時の確認項目 {#verify-the-restored-data}

隔離した復旧環境では、所有者、行数、業務キー、金額合計、代表的な JSON 値を確認してください。PRIMARY KEY・UNIQUE INDEX が残っているか、必要な権限とアプリケーションの COMMIT・ROLLBACK の流れが正常かも点検します。
マウント検索だけでは、実際の書き込み復旧の検証まで完了したことにはなりません。

オンライン RESTORE DATABASE は、論理バックアップと対象データベースの条件に従います。複数のデータベースを含むインスタンス全体のイメージと混同しないでください。
既存インスタンスを削除するオフライン復旧や REPLACE は、この実習には含めません。 [リストア構文](/ja/dbms/sql/syntax/backup-restore-mount-syntax/)と [運用手順](/ja/dbms/operations/admin/backup-restore-mount/)で、権限・停止・対象置換の条件を確認してから別途実行してください。

複数テーブルの業務整合性まで検証する場合は、バックアップコマンドの成功だけで判断しないでください。書き込み停止・業務の基準時点と、テーブル間の検証基準を併せて定めることを推奨します。
