---
type: dbms
title: VOLATILE の状態・時間集計のキーを設計する
weight: 20
toc: true
description: 機器ごとの最新 1 行とセンサー・時間ごとの集計 1 行を別々のキーで管理します。
nextstep: tables/volatile/create-alter-drop
aliases:
  - /dbms/volatile-table-usage/table-structure-schema/
  - /dbms-9.0/volatile-table-usage/table-structure-schema/
---

{{< dbms_since >}}

機器の現在の状態は機器 ID だけで識別できます。同じセンサーの 10 時と 11 時の平均を両方とも残すにはキーに時刻も含める必要があります。

| 1 行の意味 | キーの例 | 更新基準 |
|---|---|---|
| 機器の現在の状態 | `DEV-01` | 同じ機器の行を最新値で更新 |
| センサーの 1 時間集計 | `TEMP-01:2026010110` | センサーと時間帯が両方一致する場合だけ更新 |

現在の状態を変更する前に、新しく届いた記録がより新しい測定値かどうかを確認してください。周期の異なる機器が混在するなら、機器ごとの最終測定時刻も保存しておくと便利です。

<a id="primary-key-design-primary-key"></a>

## PRIMARY KEY の設計 {#primary-key-design}

VOLATILE テーブルは PRIMARY KEY なしでも作成できます。ただし、PK による検索や`ON DUPLICATE KEY UPDATE`を使用するには PRIMARY KEY が必要です。

### 単一の PRIMARY KEY {#single-primary-key}

```sql
CREATE VOLATILE TABLE ch10_schema_state (
    device_id  VARCHAR(32) PRIMARY KEY,
    state      VARCHAR(16),
    updated_at DATETIME
);
```

### 複合キーが必要な場合 {#when-a-composite-key-is-needed}

複数列の組み合わせで行を一意に識別する必要がある場合は、組み合わせたキーを別の PRIMARY KEY 列に格納します。

```sql
CREATE VOLATILE TABLE ch10_schema_hourly (
    key_id     VARCHAR(96) PRIMARY KEY,
    sensor_id  VARCHAR(64),
    hour_ts    DATETIME,
    avg_value  DOUBLE,
    sample_cnt INTEGER
);

-- 連結キーで値を入力
INSERT INTO ch10_schema_hourly
VALUES ('TEMP-01:2026010110', 'TEMP-01', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 23.5, 60);
INSERT INTO ch10_schema_hourly
VALUES ('TEMP-01:2026010111', 'TEMP-01', TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'), 24.1, 60);
INSERT INTO ch10_schema_hourly
VALUES ('TEMP-02:2026010110', 'TEMP-02', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 21.0, 60);

-- 連結キーで照会
SELECT sensor_id, avg_value FROM ch10_schema_hourly
 WHERE key_id = 'TEMP-01:2026010110';
```

結果は `TEMP-01`、23.5 です。11 時の 24.1 と別のセンサーの 21.0 はキーが異なるため除外されます。キーの作成時はセンサー ID と時刻の連結規則、タイムゾーン、日付の桁数を固定してください。

### ON DUPLICATE KEY UPDATE との併用 {#use-with-on-duplicate-key-update}

```sql
-- PRIMARY KEY 重複時に UPDATE を実行
INSERT INTO ch10_schema_state VALUES ('DEV-01', 'ONLINE', NOW)
ON DUPLICATE KEY UPDATE SET state = 'ONLINE', updated_at = NOW;
```

### 注意事項 {#considerations}

- PRIMARY KEY なしでも作成できますが、PK に基づく操作（UPSERT、PK 検索など）は使用できません。
- PRIMARY KEY が同じ行を複数保存することはできません。AUTO_INCREMENT 列のない場合、同じキーの再入力時に `ON DUPLICATE KEY UPDATE` を使えば既存行が更新されます。
- PRIMARY KEY 列は 1 つだけ指定します。

<a id="volatile-table-design"></a>

## VOLATILE テーブルの設計 {#volatile-table-design-2}

VOLATILE テーブルはデータをメモリだけに保持し、サーバー再起動時にデータが消失します。テーブル定義は残るため、設計では「何を失ってもよいか」と「どのように再充填するか」を決めます。
複数セッションで共有し、再起動後に復旧する必要がない状態やキャッシュに使用します。

[使用基準](/ja/dbms/tables/volatile/overview-use-criteria/#use-cases-volatile)を決めたら、[DDL で保持される範囲](/ja/dbms/tables/volatile/create-alter-drop/#differences-persistence-ddl)と[再起動後のロード](/ja/dbms/tables/volatile/operations-lifecycle/#data-loss)を確認します。
繰り返しの照会と更新は [REDBLACK インデックス](/ja/dbms/tables/volatile/index-performance/#index-strategy-red-black)と[重複キーの処理](/ja/dbms/tables/volatile/data-input-mutation/#on-duplicate-key-update)に分けて点検します。

このページの実習テーブルは、次のように削除します。

```sql
DROP TABLE ch10_schema_hourly;
DROP TABLE ch10_schema_state;
```

## 状態と予定の列 {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

最新状態を BOOLEAN で保持し、未受信の NULL と停止中の FALSE を区別します。Cluster では入力前にも NULL を検査します。

[型の範囲と制約](/ja/dbms/sql/types/)
