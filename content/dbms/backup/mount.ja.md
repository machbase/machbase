---
type: dbms
title: "DB のマウント"
weight: 120
toc: true
description: "別名で過去のデータを照会"
nextstep: backup/mount-table
---

{{< dbms_since "v9.0.0" >}} Standard Edition

個別 DB またはテーブルイメージに読み取り専用の別名を付けます。インスタンスは対象外です。パス末尾に backup.manifest や objects/ を追加しません。

```sql
MOUNT DATABASE '/backup/sales/inc1' TO SALES_OLD;
SELECT DEVICE, TEMP_C FROM SALES_OLD.SYS.SENSOR ORDER BY DEVICE;
UMOUNT DATABASE SALES_OLD;
```

一般利用者は MOUNT のほか USAGE と SELECT が必要です。マウント中に SYS で付与し、解除すると別名への権限も消えます。

```sql
GRANT USAGE ON DATABASE SALES_OLD TO BACKUP_USER;
GRANT SELECT ON TABLE SALES_OLD.SYS.SENSOR TO BACKUP_USER;
```

- USE せず別名.所有者.テーブルで読みます。他 DB を参照するビューは照会できません。
- S3 ではキャッシュ済みでもマウント実行者の READ を再確認します。取り消すと SYS の照会も失敗し得ます。
- 両種類とも切断後は維持され、サーバー再起動後は再設定します。解除前にカーソルを閉じます。
