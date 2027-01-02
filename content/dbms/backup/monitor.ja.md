---
type: dbms
title: "監視と容量見積もり"
weight: 190
toc: true
description: "ジョブ・保存先の統計と空き容量"
nextstep: backup/troubleshooting
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS で履歴の URI と成否を[実イメージ](/ja/dbms/backup/show/)と照合します。[列と型](/ja/dbms/reference/system-catalog/backup/)

[11-monitor.sql](/assets/dbms/backup/11-monitor.sql)

```sql
SELECT URI, STATE, FILE_COUNT, LOGICAL_BYTES, UPLOADED_BYTES
    FROM V$BACKUP_JOBS;
SELECT URI, BACKUP_TYPE, STATE, START_TIME, ELAPSED_MS, LAST_ERROR
    FROM V$BACKUP_HISTORY ORDER BY START_TIME DESC;
SELECT URI, LOGICAL_BYTES, REUSED_BYTES, COMPRESSION_RATIO
    FROM V$BACKUP_STORAGE;
SELECT URI, USER_READ_BYTES, USER_UPLOADED_BYTES, META_READ_BYTES,
       TX_ROWS_READ, LOOKUP_ROWS_READ, REUSED_BYTES, REBUILT_BYTES
    FROM V$BACKUP_CHANGE_TRACKING;
SELECT URI, STATE, RECLAIMED_BYTES FROM V$BACKUP_RECLAIM;
SELECT POLICY_NAME, STATE, NEXT_RUN, RUN_COUNT, LAST_ERROR
    FROM V$BACKUP_POLICIES;
```

## 容量の見積もり {#space}

論理 100 GiB、再利用 80 GiB、転送 10 GiB なら圧縮率は (100 − 80) ÷ 10 = 2 です。論理サイズ合計と実使用量は異なります。

- ブロックは最大 1 MiB、オブジェクトは最大 16 MiB。TRANSACTION と LOOKUP は行 ID 4,096 件単位で追跡し、1 行変更でも複数行を読み得ます。
- S3 でも TRANSACTION のローカル一時領域が必要な場合があります。試験中の最小空き容量に同時入力と増加分を見込みます。
- LOG・TAG・KV・TRANSACTION は範囲読み取りと最大 256 MiB の共有キャッシュを使用します。LOOKUP と TAG メタはマウントごとに全体を展開します。
- RECLAIM の END_TIME と LAST_ERROR は元のバックアップの値です。回収結果はコマンド自体で確認します。
