---
type: dbms
toc: true
title: "ロボットの関節角と力の時刻を照合"
weight: 6
domain: "robotics"
description: "関節信号をそろえ、2 周期の動きを再生します。"
linkTitle: "ロボット・フィジカル AI"
---

{{< dbms_since "v9.0.0" >}} Standard

4 秒の作業を 2 回再現します。関節角度 J1・J2（°）、角速度（°/s）、トルク（N·m）は 1 秒間隔、力（N）は 0.5 秒間隔です。周期と工程番号を記録し、同じ動作を比較します。

[ロボット・フィジカル AI ZIP](/assets/examples/robotics.zip) ·
[sample.csv](/assets/examples/robotics/sample.csv) ·
[sample.json](/assets/examples/robotics/sample.json) ·
[setup.sql](/assets/examples/robotics/setup.sql) · [analysis.sql](/assets/examples/robotics/analysis.sql)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを確認する {#sample}

{{< sector-lab >}}

再生後、2 秒と 6 秒を選びます。工程 2 の J1 は 60° から 85° に変化します。J2 に替えると 50° と 65°、トルクは 3 から 6 N·m です。図は相対関節角から計算した平面モデルです。

## テーブルとデータの準備 {#load}

`RT_ARM` の `NAME` は `ARM_01`、`TIME` は観測時刻、`VALUE` は関節 J1 角度（°）です。

作成する表は `RT_ARM`, `RT_FORCE`, `RT_POSE`, `RT_ARM_CHECK` です。`RT_ARM_CHECK` は Neo の自動化演習でのみ使います。

[クイックスタート](/ja/dbms/getting-started/quick-start/)で用意した**空の演習用 DB** で
[setup.sql](/assets/examples/robotics/setup.sql) を 1 回実行します。Neo で同じ DB に投入済みの場合は[検証](#verify)から始めます。
次の主テーブル定義は準備ファイルに含まれています。

[schema.sql](/assets/examples/robotics/schema.sql) · 主テーブル定義の抜粋

```sql
CREATE TAG TABLE RT_ARM (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    J2 DOUBLE,
    SPEED_DPS DOUBLE,
    TORQUE_NM DOUBLE,
    CYCLE_ID INTEGER,
    STEP_ID INTEGER
);
```

### 結果の検証 {#verify}

[verify.sql](/assets/examples/robotics/verify.sql) の `ARM_01` の結果は **8 件** です。最大トルク（N·m）が **6** であることを確認します。

```sql
SELECT COUNT(*) AS N, MAX(TORQUE_NM) AS METRIC FROM RT_ARM WHERE NAME = 'ARM_01';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_ARM);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

結果表の時刻は UTC です。SQL ツールの[タイムゾーン](/ja/dbms/query/time-zones/)が日本標準時の場合、
最初の観測は 00:00:00 UTC と同じ瞬間の **09:00:00** と表示されます。

## 関節角と力の時刻をそろえる {#analyze}

[analysis.sql](/assets/examples/robotics/analysis.sql)

```sql
SELECT a.CYCLE_ID, a.STEP_ID, a.VALUE AS J1, a.J2, a.TORQUE_NM,
       f.VALUE AS FORCE_N, TO_TIMESTAMP(f.TIME) AS FORCE_NS
FROM RT_ARM a ASOF JOIN RT_FORCE f
ON a.NAME = f.NAME TOLERANCE 500ms
ORDER BY a.TIME;
```

工程 2 の 2 行を抜粋します。

| CYCLE_ID | STEP_ID | J1 | J2 | TORQUE_NM | FORCE_N | FORCE_NS |
|---|---|---|---|---|---|---|
| 1 | 2 | 60 | 50 | 3 | 6 | 1767225602000000000 |
| 2 | 2 | 85 | 65 | 6 | 11 | 1767225606000000000 |

関節 8 件を左側に置き、力 16 件を結合します。`ASOF JOIN` は同じアームで同時刻または過去 500 ms 以内の最新の力を選びます。
工程 2 は 1 周期目が **60°、50°、3 N·m、6 N**、2 周期目が **85°、65°、6 N·m、11 N** です。
6.5 秒の 9 N は 6 秒の動作より後の値です。別の装置では時計の同期を確認します。

## 周期ごとの姿勢と配列要素の比較 {#detail}

[detail.sql](/assets/examples/robotics/detail.sql)

```sql
SELECT STEP_ID, MAX(CASE WHEN CYCLE_ID = 1 THEN VALUE END) AS BASE_J1,
       MAX(CASE WHEN CYCLE_ID = 2 THEN VALUE END) AS TEST_J1,
       MAX(CASE WHEN CYCLE_ID = 2 THEN TORQUE_NM END) AS TEST_NM
FROM RT_ARM WHERE NAME = 'ARM_01'
GROUP BY STEP_ID ORDER BY STEP_ID;

SELECT TS, ANGLES[0] AS J1, ANGLES[1] AS J2
FROM RT_POSE ORDER BY TS;
```

| STEP_ID | BASE_J1 | TEST_J1 | TEST_NM |
|---|---|---|---|
| 0 | 0 | 0 | 1 |
| 1 | 30 | 30 | 2 |
| 2 | 60 | 85 | 6 |
| 3 | 20 | 20 | 2 |

各周期の各工程は 1 行です。この条件で `MAX(CASE …)` により 2 周期を横に並べると、J1 は工程 2 のみ 25° 差があります。
姿勢を一括で読む場合は `RT_POSE` の `DOUBLE[2]` に格納した角度を `ANGLES[0]`、`ANGLES[1]` で参照します。ログ表の `TS` は計測時刻です。

## 次のステップ {#next}

[Neo でダッシュボードと API を作成](/ja/neo/cookbook/robotics/#dashboard) · [ほかの SQL 演習](/ja/dbms/cookbook/)
