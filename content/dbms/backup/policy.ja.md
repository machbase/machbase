---
type: dbms
title: "自動バックアップポリシー"
weight: 180
toc: true
description: "実行間隔、完全バックアップ周期と保持条件"
nextstep: backup/monitor
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS がスケジュールと保持規則を登録します。新しい実習フォルダーを使います。以下は手動で 1 回実行後に停止します。

[07-policy.sql](/assets/dbms/backup/07-policy.sql)

```sql
USE MACHBASEDB;
CREATE BACKUP POLICY SALES_DAILY ON DATABASE SALES INTO DISK = '/backup/schedules' EVERY 1 DAY AT '02:00:00' FULL EVERY 7 RUNS RETAIN 30 DAYS KEEP LAST 7 WITH (COMPRESSION = LZ4, PARALLEL = 4);
EXECUTE BACKUP POLICY SALES_DAILY;
SHOW BACKUP POLICIES;
SHOW BACKUP '/backup/schedules/SALES_DAILY';
ALTER BACKUP POLICY SALES_DAILY DISABLE;
```

{{< dbms-lab "policy" "完全・増分の予定と保持時点を計算" >}}

## 予定と保持条件 {#schedule}

- EVERY は正整数と SECOND、MINUTE、HOUR、DAY を指定し AT は DAY 専用です。作成時の UTC オフセットが固定され夏時間には追従しません。停止中の未実行分は直近 1 回だけ補います。
- FULL EVERY 7 RUNS は通常成功 1・8・15 回目が完全です。省略すると毎回完全です。基準消失や追跡中断時も完全に切り替わるため BACKUP_TYPE を確認します。
- 直近 30 日**または**直近 7 件を保持します。両方の対象外だけが削除候補です。両条件省略時は自動削除しません。使用中、最後の成功、他ポリシー、手動バックアップを保護します。

## S3 · CRON {#cron}

それぞれ独立した予定です。VAULT、保存先と容量を確認し必要なものだけ実行します。

```sql
USE MACHBASEDB;
CREATE BACKUP POLICY WEEKLY_SERVER ON DATABASE INTO S3 = '@SYS.VAULT/server' CRON '0 3 * * 0' RETAIN 30 DAYS;
CREATE BACKUP POLICY SENSOR_HOURLY ON TABLE SALES.SYS.SENSOR INTO S3 = '@SYS.VAULT/sensor' EVERY 1 HOUR FULL EVERY 24 RUNS KEEP LAST 48;
```

CRON は分・時・日・月・曜日で、例は日曜（0 または 7）の 03 時です。日と曜日を制限すると片方の一致で実行します。ON TABLE の 2 要素は所有者.テーブルで、他 DB は 3 要素を指定します。

## ENABLE / DISABLE / DROP {#manage}

```sql
ALTER BACKUP POLICY SALES_DAILY ENABLE;
ALTER BACKUP POLICY SALES_DAILY DISABLE;
DROP BACKUP POLICY SALES_DAILY;
```

EXECUTE は成功回数と保持判定に含み予定時刻は変えません。無効時は手動実行もできません。再開時は回数を維持し次回を計算します。DROP は予定のみを削除し同名で再作成しても旧時点は自動削除されません。

## パス長 {#length}

DISK の絶対パスと S3 キーは時点・ファイル名込みで UTF-8 の 1,024 バイト以内です。増分は管理用に 149 バイトを残し、ポリシー名まで 875 バイト以内にします。S3 はバケット込みの時点 URI も 1,024 バイト以内です。ステージは実パスで計算します。
