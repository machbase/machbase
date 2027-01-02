---
type: dbms
title: "旧バージョンからの移行"
weight: 210
toc: true
description: "旧形式とスクリプトの点検"
nextstep: troubleshooting/recovery-backup
---

{{< dbms_since "v9.0.0" >}} Standard Edition

> **旧形式の DISK・S3 は直接読み込み・変換できません。** 現行マニフェストは MBBACK01、分割索引は MBINDX01 です。改名や媒体変更では変換できません。

1. 旧環境、バックアップと親チェーンを保管し、同じバージョンの別環境で復元します。
2. 論理出力して[新規 DB に移行](/ja/dbms/whats-new/upgrade/)し、定義・件数・合計・アカウント・権限を照合します。
3. 新しい場所で完全バックアップを作成し検証・復元試験後に増分と予定を開始します。旧形式はマウント、検証、復元、AFTER の基準に使えません。

## 旧スクリプトの確認 {#scripts}

{{< dbms_version_status "changed" "v9.0.0" >}}

| 従来の目的 | 現行の指定 |
|---|---|
| 既定 DB を保存してマウント | `BACKUP DATABASE MACHBASEDB` を明記。省略は常に全体 |
| USE SALES 後の名前省略 | `BACKUP DATABASE SALES` と明記 |
| LOG 期間後の増分 | どの型でも期間なしの完全から再開 |

旧案の BACKUP INSTANCE と ON INSTANCE は名前なし DATABASE に、SHOW BACKUPS IN は `SHOW BACKUP 'path'` に置き換えます。REPOSITORY と ATTACH は非対応です。[変更履歴](/ja/dbms/reference/support-scope-constraints/compatibility-version/#backup-format)
