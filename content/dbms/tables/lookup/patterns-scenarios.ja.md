---
type: dbms
title: LOOKUP のコード表・設備・しきい値の例
weight: 90
toc: true
description: 同じ温度 90 でもしきい値の変更でアラーム判定が変わる理由と、当時の基準を残すべき場合を確認します。
nextstep: tables/lookup/operations-lifecycle
aliases:
  - /dbms/lookup-table-usage/patterns-scenarios/
  - /dbms/lookup-table-usage/reference-master-modeling/
  - /dbms-9.0/lookup-table-usage/patterns-scenarios/
  - /dbms-9.0/lookup-table-usage/reference-master-modeling/
---

{{< dbms_since >}}

温度 90 を正常と表示していたレポートを再実行したら、今度はアラームと表示されました。元データは変わっていませんが、センサーの上限が 100 から 85 に変わり、**現在の基準で過去の測定値を判定し直した**ためです。

| 必要な結果 | 使う例 |
|---|---|
| 状態番号を分かりやすい名前で表示 | [コード表](#lookup-pattern-code-table) |
| 部門ごとの担当センサーだけを照会 | [設備マスターと TAG](#lookup-pattern-equipment-master) |
| 同じ測定値を変更後の基準と比較 | [アラームのしきい値](#lookup-pattern-threshold) |
| 小規模な管理履歴に入力番号を付与 | [SEQUENCE](#lookup-pattern-sequence-master) |

しきい値の例では、前の設備マスターの例で作成した `ch9_pattern_sensor` を使います。

<a id="use-cases-lookup"></a>

## 活用例 {#use-cases}

LOOKUP テーブルは、次のようなデータの保存に適しています。

<a id="lookup-pattern-data-types"></a>

## 適したデータの種類 {#suitable-data-types}

| 種類 | 例 |
|------|------|
| コードテーブル | 国コード、言語コード、状態コード |
| マスターデータ | 設備一覧、製品分類、部門情報 |
| リアルタイム更新の参照データ | 為替レートテーブル、しきい値設定 |
| タグメタデータの代替 | センサー情報（小規模） |

<a id="lookup-pattern-code-table"></a>

<a id="patterns-reference-design"></a>

## コードテーブル {#code-tables}

```sql
CREATE LOOKUP TABLE ch9_pattern_country (
    code   VARCHAR(4)   PRIMARY KEY,
    name   VARCHAR(64),
    region VARCHAR(32)
);

INSERT INTO ch9_pattern_country VALUES ('KR', '大韓民国', 'Asia');
INSERT INTO ch9_pattern_country VALUES ('US', '米国', 'America');
UPDATE ch9_pattern_country SET name = 'United States' WHERE code = 'US';

SELECT code, name FROM ch9_pattern_country ORDER BY code;
```

2 行が返り、US の行の name だけが `United States` に変わっています。

状態コードやアラームコードも同じ方法で管理し、元のイベントと JOIN して使用します。

```sql
CREATE LOOKUP TABLE ch9_pattern_status (
    code  VARCHAR(16) PRIMARY KEY,
    label VARCHAR(64),
    color VARCHAR(16)
);
INSERT INTO ch9_pattern_status VALUES ('RUN',  '稼働', 'green');
INSERT INTO ch9_pattern_status VALUES ('STOP', '停止', 'red');

CREATE LOG TABLE ch9_pattern_event (
    event_time DATETIME,
    device_id  VARCHAR(64),
    status     VARCHAR(16)
);
INSERT INTO ch9_pattern_event
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 'DEV-01', 'RUN');
INSERT INTO ch9_pattern_event
VALUES (TO_DATE('2026-01-01 10:05:00', 'YYYY-MM-DD HH24:MI:SS'), 'DEV-01', 'STOP');
EXEC TABLE_FLUSH(ch9_pattern_event);

SELECT e.event_time, e.device_id, c.label
  FROM ch9_pattern_event e
  JOIN ch9_pattern_status c ON e.status = c.code
 ORDER BY e.event_time;
```

2 行にはコードの代わりに `稼働`、`停止` のラベルが表示されます。コード表にない状態がイベントに含まれると INNER JOIN でその行が除外されるため、コード表の登録漏れも確認します。

<a id="lookup-pattern-equipment-master"></a>

## 設備マスター {#equipment-master-data}

```sql
CREATE LOOKUP TABLE ch9_pattern_equip (
    equip_id   VARCHAR(32) PRIMARY KEY,
    equip_name VARCHAR(128),
    location   VARCHAR(64),
    dept       VARCHAR(64),
    install_dt DATETIME
);
INSERT INTO ch9_pattern_equip
VALUES ('TEMP-01', 'Boiler', 'Seoul', 'Production',
        TO_DATE('2025-01-01', 'YYYY-MM-DD'));
INSERT INTO ch9_pattern_equip
VALUES ('TEMP-02', 'Chiller', 'Busan', 'Facility',
        TO_DATE('2025-01-01', 'YYYY-MM-DD'));
```

TAG テーブルのセンサーデータと JOIN すると、場所や部門などのマスターデータも検索できます。

```sql
CREATE TAG TABLE ch9_pattern_sensor (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
INSERT INTO ch9_pattern_sensor
VALUES ('TEMP-01', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 90.0);
INSERT INTO ch9_pattern_sensor
VALUES ('TEMP-02', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 20.0);
EXEC TABLE_FLUSH(ch9_pattern_sensor);

SELECT d.name, m.location, m.dept, d.value
  FROM ch9_pattern_sensor d
  JOIN ch9_pattern_equip m ON d.name = m.equip_id
 WHERE m.dept = 'Production'
 ORDER BY d.name;
```

TEMP-01 の 1 行だけが返ります。部門の条件は LOOKUP 側の列を使うので、条件を変えると TAG の元データが同じでも結果集合が変わります。

<a id="lookup-pattern-threshold"></a>

## しきい値設定 {#threshold-settings}

<figure class="dbms-figure">
<figcaption>同じ測定値に現在のしきい値を適用した結果</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="TEMP-01 の値 90 は上限 100 では正常ですが、上限 85 では超過です。" viewBox="0 0 760 190" xmlns="http://www.w3.org/2000/svg">
<title>同じ測定値に現在のしきい値を適用した結果</title>
<text x="115" y="28" class="flow-label">TAG 測定履歴</text>
<text x="383" y="28" class="flow-label">LOOKUP の現在の基準</text>
<text x="642" y="28" class="flow-label">クエリ時の判定</text>
<rect x="22" y="73" width="182" height="68" rx="8" fill="var(--mist)"/>
<text x="113" y="105">TEMP-01</text>
<text x="113" y="125" class="flow-detail">測定値 90</text>
<rect x="278" y="44" width="210" height="55" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="383" y="69.5">変更前 · 100</text>
<text x="383" y="89.5" class="flow-detail">最初の上限</text>
<rect x="278" y="117" width="210" height="55" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="383" y="142.5">変更後 · 85</text>
<text x="383" y="162.5" class="flow-detail">新しい上限</text>
<rect x="545" y="44" width="192" height="55" rx="8" fill="var(--tint)"/>
<text x="641" y="69.5">正常</text>
<text x="641" y="89.5" class="flow-detail">90 ≤ 100</text>
<rect x="545" y="117" width="192" height="55" rx="8" fill="var(--sand)"/>
<text x="641" y="142.5">超過</text>
<text x="641" y="162.5" class="flow-detail">90 &gt; 85</text>
<path d="M204 107 H241 V72 H277 m-8 -6 8 6 -8 6 M241 107 V145 H277 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<path d="M488 72 H544 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<path d="M488 145 H544 m-8 -6 8 6 -8 6" fill="none" stroke="var(--c)" stroke-width="2"/>
</svg>
</div>
<div class="flow-compact">
<div><strong>元の TAG</strong><br>TEMP-01 の測定値 90</div>
<div><strong>上限 100</strong><br>90 は上限以内で正常</div>
<div><strong>上限を 85 に変更</strong><br>同じ 90 が上限を超過</div>
</div>
<p>2 つの基準は変更前と変更後の値です。現在の 1 行を変更しても、変更前の基準は自動では保存されません。</p>
</figure>

```sql
CREATE LOOKUP TABLE ch9_pattern_threshold (
    sensor_name VARCHAR(64) PRIMARY KEY,
    low_limit   DOUBLE,
    high_limit  DOUBLE,
    alert_level SHORT
);
INSERT INTO ch9_pattern_threshold VALUES ('TEMP-01', 0.0, 100.0, 1);
INSERT INTO ch9_pattern_threshold VALUES ('TEMP-02', 0.0, 100.0, 1);

-- リアルタイムのしきい値変更
UPDATE ch9_pattern_threshold SET high_limit = 85.0 WHERE sensor_name = 'TEMP-01';
```

しきい値テーブルは、TAG データと結合してアラーム条件を判定するために使用します。

```sql
SELECT s.name, s.value, t.high_limit
  FROM ch9_pattern_sensor s
  JOIN ch9_pattern_threshold t ON s.name = t.sensor_name
 WHERE s.value > t.high_limit
 ORDER BY s.name;
```

TEMP-01 だけが超過と判定されます。値 90 は変更前の上限 100 では正常でした。同じ元データでもしきい値の変更時点によって判定が変わることを、併せて記録してください。

過去のアラームを当時の状態で復元するには、測定時の基準と判定結果を一緒に残すか、センサーごとの基準と適用期間を[履歴テーブル](/ja/dbms/tables/log/)に記録してください。
現在の 1 行を上書きするだけでは以前の基準が分かりません。

<a id="lookup-pattern-sequence-master"></a>

## SEQUENCE による履歴番号 {#assign-history-ids-with-sequence}

小規模な管理履歴や運用イベントに連番が必要なら、SEQUENCE 列を使用できます。

```sql
CREATE LOOKUP TABLE ch9_pattern_note (
    seq        LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    target_id  VARCHAR(64),
    note       VARCHAR(512),
    created_at DATETIME
);

INSERT INTO ch9_pattern_note
VALUES (NEXTVAL(seq), 'TEMP-01', 'threshold changed', NOW);
INSERT INTO ch9_pattern_note
VALUES (NEXTVAL(seq), 'TEMP-02', 'inspection done', NOW);

SELECT seq, target_id FROM ch9_pattern_note ORDER BY seq;
```

seq は 1 と 2 です。大量の元の履歴は LOG テーブルに保存し、LOOKUP を小規模に保ちます。

このページの実習オブジェクトは、次のように削除します。

```sql
DROP TABLE ch9_pattern_note;
DROP TABLE ch9_pattern_threshold;
DROP TABLE ch9_pattern_sensor;
DROP TABLE ch9_pattern_equip;
DROP TABLE ch9_pattern_event;
DROP TABLE ch9_pattern_status;
DROP TABLE ch9_pattern_country;
```

<a id="lookup-pattern-not-suitable"></a>

## 適さない場合 {#unsuitable-cases}

- 明示的トランザクションと一般的なリレーショナル DML が必要なデータ → TRANSACTION テーブルを推奨
- UPDATE が不要な追加専用の履歴 → LOG テーブルを推奨
- センサー計測値 → TAG テーブルを推奨
- 再起動後に消えてもよい最新状態キャッシュ → VOLATILE テーブルを推奨
