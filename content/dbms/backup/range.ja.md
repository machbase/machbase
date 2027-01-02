---
type: dbms
title: "期間バックアップ"
weight: 80
toc: true
description: "両端の時刻とテーブルごとの抽出基準"
nextstep: backup/options
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[増分実習](/ja/dbms/backup/incremental/)と同じ時間帯で実行します。両端を含み、終了は開始より後です。1 月 2 日と 3 日の午前 0 時の 2 行、合計 46 です。

[04-range.sql](/assets/dbms/backup/04-range.sql)

```sql
USE SALES;
BACKUP TABLE SYS.SENSOR FROM TO_DATE('2026-01-02 00:00:00') TO TO_DATE('2026-01-03 00:00:00') INTO DISK = '/backup/sensor/range01';
VERIFY BACKUP '/backup/sensor/range01';
MOUNT TABLE SYS.SENSOR AS SENSOR_RANGE IN DATABASE '/backup/sensor/range01';
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SENSOR_RANGE;
UMOUNT TABLE SENSOR_RANGE IN DATABASE '/backup/sensor/range01';
USE MACHBASEDB;
```

| 種類 | 対象 |
|---|---|
| LOG | `_ARRIVAL_TIME` |
| TAG / KEYVALUE | BASETIME / DATETIME |
| TAG · BASEDISTANCE | 全距離 |
| LOOKUP / TAG METADATA | 全スナップショット |
| TRANSACTION | 確定済みの全スナップショット |

23:59:59 より後の小数秒は含みません。範囲指定は照会・復元する行に適用され、物理ファイルに範囲外のバイトが残る場合があります。全種類で AFTER との併用および期間イメージを基準にした増分は不可です。
