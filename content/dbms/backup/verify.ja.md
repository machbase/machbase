---
type: dbms
title: "整合性検証 · VERIFY"
weight: 110
toc: true
description: "共有ブロックの検証と復元テスト"
nextstep: backup/mount
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS で[最初のイメージ](/ja/dbms/backup/first/)を確認します。増分作成後は 2 文目で再利用データも検証します。

```sql
VERIFY BACKUP '/backup/sales/full';
VERIFY BACKUP '/backup/sales/inc1';
```

1. SHOW BACKUP で範囲・対象・時刻・コピー状態を確認します。
2. VERIFY BACKUP はマニフェスト、構成、長さ、展開結果、チェックサムを検査します。マウント照会では未読部分が残ります。S3 は共有ブロックの読み取り費用も見込みます。
3. 別環境で復元、再起動、照会と書き込みを試します。復元先アカウントと[制約](/ja/dbms/backup/online/#limits)も確認します。

失敗時は原本を保持し[正常なコピーを確認](/ja/dbms/backup/troubleshooting/)します。
