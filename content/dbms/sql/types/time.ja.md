---
type: dbms
title: TIME で 1 日の中の時刻を扱う
weight: 80
toc: true
description: 繰り返す勤務の開始時刻を保存し、秒の小数部の丸め、日付の境界、日付を組み合わせたときの違いを確認します。
aliases:
  - /dbms/reference/sql/types/time/
---

{{< dbms_since "v9.0.0" >}}

毎日の開始時刻には `TIME(p)` を使います。小数秒の桁数 `p` は 0～9 で、既定値は 9 です。期間の計算には [INTERVAL](/ja/dbms/sql/syntax/interval/) を使います。

```sql
SELECT CAST('08:30:00.123456789' AS TIME(6));
```

結果は `08:30:00.123457` です。格納時と CAST 時に指定桁数に丸めます。

| 宣言 | 小数秒の桁数 | 同じ入力に対する時刻 |
|---|---:|---|
| `TIME(0)` | 0 | `08:30:00` |
| `TIME(3)` | 3 | `08:30:00.123` |
| `TIME(6)` | 6 | `08:30:00.123457` |
| `TIME` または `TIME(9)` | 9 | `08:30:00.123456789` |

`TIME '08:30'` のように秒は省略できます。範囲は 00:00:00 から 23:59:59.999999999 です。24 時、うるう秒、時差付きの値、丸めで翌日になる値はエラーです。

## 勤務日と開始時刻の結合 {#work-plan}

勤務日、勤務の有無、開始時刻を別々に保存します。次の例では 101 番は 2 列を省略し、デフォルトの `TRUE` と 09:00 が入ります。103 番は休みのため、開始時刻に NULL を明示しています。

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

103 番は `WHERE on_duty` が偽になるため結果から除外されます。次の例ではセッションのタイムゾーンをソウルに変更し、日付と時刻を結合した後、UTC の時刻をソウルの日付と時刻に分けます。先に[現在のセッションのタイムゾーン](/ja/dbms/sql/syntax/system-session-alter-syntax/#settings90)を確認してください。

```sql
ALTER SESSION SET TIMEZONE='Asia/Seoul';
SELECT work_day + starts_at AS local_start
FROM MB90_work_plan WHERE employee_id = 101;
SELECT CAST(TO_DATE('2024-05-06T23:00:00Z') AS DATE) AS seoul_day,
       CAST(TO_DATE('2024-05-06T23:00:00Z') AS TIME) AS seoul_time;
```

`local_start` はソウルの 2024 年 2 月 29 日 09 時を表す DATETIME です。UTC の 5 月 6 日 23 時はソウルの 5 月 7 日 08 時なので、`seoul_day` と `seoul_time` はどちらも元の UTC の値と異なります。

確認が終わったらセッションのタイムゾーンを元に戻してください。続いて [Python での取得](/ja/dbms/connect/python/#nano90)を行う場合は、その作業が終わるまでテーブルを残します。最後にこの実習で作成したテーブルだけを削除します。

```sql
DROP TABLE MB90_work_plan;
```

## 午前 0 時に近い入力 {#input-near-midnight}

次の文は丸めると 24:00:00 になり、`ERR-02040` を返します。小数秒まで保持するには桁数を増やしてください。計算結果が翌日に繰り越されたことも保存するには、[先に日付と時刻を合わせてから期間を計算](/ja/dbms/sql/syntax/interval/#order-of-date-and-time-operations)します。

```sql
SELECT CAST('23:59:59.5' AS TIME(0));
```

## 丸め後の範囲確認 {#round-limit}

`TIME(p)` と `TIMESTAMP(p) WITHOUT TIME ZONE` は、指定した小数秒精度での**丸め後の値**が範囲内に収まる必要があります。
たとえば `23:59:59.9999` は `TIME(3)` で翌日に繰り上がります。範囲外では INSERT と APPEND がともに `ERR-02040` を報告します。APPEND の失敗行と[時刻型の変換](/ja/dbms/query/time-zones/#mixed-time)を確認します。
