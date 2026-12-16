---
type: docs
title: 'TIME'
weight: 80
toc: true
---

{{< dbms_since "v9.0.0" >}}

毎日の開始時刻には `TIME(p)` を使います。小数秒の桁数 `p` は0～9で、既定値は9です。期間の計算には [INTERVAL](../../syntax/interval/) を使います。

```sql
SELECT CAST('08:30:00.123456789' AS TIME(6));
```

結果は `08:30:00.123457` です。格納時と CAST 時に指定桁数に丸めます。

`TIME '08:30'` のように秒は省略できます。範囲は 00:00:00 から 23:59:59.999999999 です。24時、うるう秒、時差付きの値、丸めで翌日になる値はエラーです。

## 勤務日と開始時刻の結合 {#work-plan}

```sql
CREATE LOG TABLE MB90_work_plan (
    employee_id INTEGER,
    on_duty BOOLEAN NOT NULL DEFAULT TRUE,
    work_day DATE,
    starts_at TIME(6) DEFAULT TIME '09:00'
);
INSERT INTO MB90_work_plan (employee_id, work_day)
VALUES (101, DATE '2024-02-29');
INSERT INTO MB90_work_plan VALUES
    (102, TRUE, DATE '2024-03-01', TIME '08:30:00.123456789');
INSERT INTO MB90_work_plan VALUES
    (103, FALSE, DATE '2024-03-01', NULL);
SELECT employee_id, work_day, starts_at
FROM MB90_work_plan
WHERE on_duty
ORDER BY employee_id;
```

| employee_id | work_day | starts_at |
|---|---|---|
| 101 | 2024-02-29 | 09:00:00.000000 |
| 102 | 2024-03-01 | 08:30:00.123457 |

103番は非勤務です。日付と時刻を足すとソウル基準の DATETIME になります。UTC の5月6日23時はソウルで5月7日08時です。

```sql
ALTER SESSION SET TIMEZONE='Asia/Seoul';
SELECT work_day + starts_at AS local_start
FROM MB90_work_plan WHERE employee_id = 101;
SELECT CAST(TO_DATE('2024-05-06T23:00:00Z') AS DATE) AS seoul_day,
       CAST(TO_DATE('2024-05-06T23:00:00Z') AS TIME) AS seoul_time;
```

[Python の照会](../../../../development-tools-integration/python/#nano90)後にテーブルを削除します。

```sql
DROP TABLE MB90_work_plan;
```

次の値は丸めで翌日となるためエラー2040です。

```sql
SELECT CAST('23:59:59.5' AS TIME(0));
```
