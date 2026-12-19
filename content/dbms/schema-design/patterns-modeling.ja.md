---
type: dbms
title: 測定値・アラーム・作業状態のモデル設計例
weight: 50
toc: true
description: 時間と距離、元データとキャッシュ、現在と過去の属性を分けて扱う設計例を比較します。
nextstep: tables
aliases:
  - /dbms/data-modeling-table-design/patterns-modeling/
  - /dbms-9.0/data-modeling-table-design/patterns-modeling/
---

{{< dbms_since >}}

まず分析したい問いを選び、答えるのにどの時点のデータが必要かを決めます。たとえば機器を移設した場合、今日の設置場所だけでは先月停止したときの場所は分かりません。

| 現場での疑問 | 設計例 |
|---|---|
| 1 時間平均と実際の使用量はどう違うか | [時間軸と計量単位](#time-axis-modeling) |
| 配管の同じ位置を複数回検査したらどうするか | [距離軸と検査回の区別](#distance-axis-modeling) |
| 画面を素早く更新して再起動後に復旧するには | [現在の状態のキャッシュ](#state-cache-status-modeling) · [永続データと一時状態](#persistent-temporary) |
| アラーム発生時の状況を確認するには | [イベントとログ](#event-log-modeling-logs) · [マスターデータ](#reference-master-modeling) |
| 新しい行を追加するか、既存の行を修正するか | [INSERT と UPDATE](#insert-update) |
| 測定の元データと設備台帳を結び付けるには | [JOIN とメタデータ](#join-metadata-design) · [テーブルの組み合わせ](#table-types-patterns-combined-type) |

各節は異なるモデルです。1 本のスクリプトとして続けて実行しないでください。専用の実習用 DB で既存のオブジェクトがないことを先に確認します。スキーマを作成しただけでは収集、集計、キャッシュ更新は自動化されません。
アプリケーションやスケジューラーの更新時点と、失敗後の再処理方法も決めます。

| 事例 | そのまま実行した場合 |
|---|---|
| メーター、配管、アラームのスキーマ | 入力形式の設計例です。サンプルを自分で入力しないと以下の条件付きクエリと区間集計は 0 行です。 |
| 状態キャッシュとコード表 | `DEV-01` を実際に入力し、状態コード、日本語の表示名、表示色を確認できます。 |
| 集計キャッシュ | 先に元データを入力すると集計結果が作られます。通常更新と再起動後の復旧は状況に応じて片方だけを実行してください。 |

値の入力から結果までを確認するには[電力量の計算](/ja/dbms/cookbook/energy-total/)、[距離軸の照会](/ja/dbms/tables/tag/query-analysis/#tag-query-distance)、[アプリケーションログ](/ja/dbms/tables/log/patterns-scenarios/)を使ってください。

<a id="time-axis-modeling"></a>

## 時間軸モデリング {#time-axis-modeling-2}

まずメーターの数値が増え続ける**累積指示値**なのか、各区間の**使用量**なのかを確認します。累積指示値が 100 から 105 に増え、交換やリセットがなければ、その間の使用量は 5 です。
各区間の使用量がそれぞれ 100 と 105 なら合計は 205 です。

時間を基準軸とするパターンで、センサー計測、エネルギー監視、環境データなどに適しています。

1 行はメーター 1 台の 1 回の観測です。`time` には受信時刻ではなく測定時刻を使用し、`kwh` が累積指示値か区間使用量かを収集規則に記録します。
次のスキーマは電圧と電流も同じ観測に含まれることが前提です。測定周期や時刻が違う場合は無理に同じ行にまとめず、別の時系列として保存するか欠測処理の規則を決めます。

### TAG テーブルの基本パターン {#basic-tag-table-design}

```sql
CREATE TAG TABLE power_meter (
    meter_id  VARCHAR(32) PRIMARY KEY,
    time      DATETIME    BASETIME,
    kwh       DOUBLE,
    voltage   DOUBLE,
    current   DOUBLE
) METADATA (
    location  VARCHAR(64),
    phase     SHORT,
    rating_kw DOUBLE
);
```

### 時間範囲の集計 {#time-range-aggregation}

```sql
-- 直近 24 時間の検針値の平均と最大値を 1 時間単位で取得
SELECT meter_id,
       DATE_TRUNC('hour', time, 1) AS hour,
       AVG(kwh) AS avg_kwh,
       MAX(kwh) AS peak_kwh
FROM power_meter
WHERE time >= NOW - 86400000000000
GROUP BY meter_id, hour
ORDER BY meter_id, hour;
```

この条件は 24 時間前という**下限**だけを指定します。誤って未来の時刻を格納した行まで読み込まないよう、同じ基準時刻を上限にも指定してください。結果は観測値のある時間帯ごとの平均と最大値です。

`kwh` が累積電力量なら、上の平均はメーター指示値の平均であり、時間当たりの消費量ではありません。区間消費量は開始・終了値の差に、初期化・交換・上限超過の処理規則を適用して求めます。
電力（kW）と電力量（kWh）も区別して列名と単位を決めます。

### 複数の時間分解能で保存 {#store-data-at-several-resolutions}

高解像度の元データと低解像度の集計データを、別テーブルに保存します。

```sql
-- 元データ（秒単位）
CREATE TAG TABLE power_raw (
    meter_id VARCHAR(32) PRIMARY KEY,
    time     DATETIME    BASETIME,
    kwh      DOUBLE
);

-- 1 分集計を VOLATILE または別の TAG テーブルにキャッシュ
CREATE VOLATILE TABLE power_1min (
    key_id   VARCHAR(80) PRIMARY KEY,
    meter_id VARCHAR(32),
    ts       DATETIME,
    avg_kwh  DOUBLE,
    max_kwh  DOUBLE
);
```

この DDL は保存領域を作るだけです。アプリケーションが `power_1min` の `key_id` にメーターと区間を一意に識別する値を設定し、集計値を入力します。
VOLATILE の結果は再起動で消えるため、長期集計の保存先にはしません。元データ削除後も必要な統計は、永続 TAG または対応 ROLLUP に保持し、それぞれの保持ポリシーを確認します。

### タイムゾーン処理 {#time-zone-handling}

DATETIME は時点を表し、文字列の入力と出力は接続環境のタイムゾーンの影響を受けます。韓国時間で表示するにはクライアントのタイムゾーンを合わせます。
保存値に 9 時間を加えると時点自体が 9 時間後に変わるため、同じ時点を別のタイムゾーンで表示する処理と区別してください。

```sql
-- クライアントのタイムゾーンを確認し、元の時刻を取得
SELECT meter_id,
       time,
       kwh
FROM power_meter
WHERE meter_id = 'MTR-001'
  AND time >= '2024-01-01 00:00:00';
```

入力のタイムゾーンと接続設定が異なる場合は、入力前に基準を統一します。JDBC の `TIMEZONE` 例は [JDBC 接続](/ja/dbms/connect/jdbc/)を参照してください。

<a id="distance-axis-modeling"></a>

## 距離軸モデリング {#distance-axis-modeling-2}

距離・位置を基準軸とするパターンで、パイプライン検査、道路センサー、レーザースキャンなどに適しています。

距離軸は時間軸の表示形式を変えたものではありません。時間軸専用の ROLLUP や Retention をそのまま適用できません。同じ配管を繰り返し検査するなら `pipe_id` だけで別々の検査回が混ざらないよう、検査回の識別子やテーブルを分ける基準を決めます。
下の例では 1 本の配管の 1 回の検査を想定し、距離の単位は m、厚さの単位は mm です。

### 基本パターン {#basic-pattern}

```sql
CREATE TAG TABLE pipeline_thickness (
    pipe_id   VARCHAR(32) PRIMARY KEY,
    distance  DOUBLE      BASEDISTANCE,    -- 距離はメートル単位
    thickness DOUBLE,
    temp      DOUBLE
);
```

### 範囲データの検索 {#query-a-range}

```sql
-- 配管 ID ごとに 0～50 m の範囲を照会
SELECT pipe_id, distance, thickness
FROM pipeline_thickness
WHERE pipe_id = 'PIPE-A'
  AND distance BETWEEN 0.0 AND 50.0
ORDER BY distance;

-- しきい値未満の区間を検索
SELECT pipe_id, distance, thickness
FROM pipeline_thickness
WHERE pipe_id = 'PIPE-A'
  AND thickness < 8.0   -- 厚さ 8mm 未満の箇所
ORDER BY distance;
```

最初のクエリは 0 m と 50 m の地点も含みます。2 番目は厚さが **8 mm 未満**の地点だけを探します。厚さがちょうど 8 mm なら除外されますが、位置条件がないため 50 m を超える薄い地点も対象です。

2 つのクエリでは条件の性質が異なります。最初の `distance` は `BASEDISTANCE` で宣言した軸なので、区間を指定すると読み込む範囲自体が狭くなります。
2 番目の `thickness` は通常の値列のため、対象配管の距離範囲を読んでから値で絞り込みます。

薄くなった区間を探すクエリでは、しきい値と一緒に距離範囲を指定して読み込む量を減らすとよいでしょう。

### 距離に基づく集計 {#distance-based-aggregation}

```sql
-- 10m 区間ごとの平均厚さ
SELECT pipe_id,
       FLOOR(distance / 10.0) * 10 AS segment_start,
       AVG(thickness) AS avg_thickness,
       MIN(thickness) AS min_thickness
FROM pipeline_thickness
WHERE pipe_id = 'PIPE-A'
GROUP BY pipe_id, FLOOR(distance / 10.0) * 10
ORDER BY segment_start;
```

`FLOOR(distance / 10.0) * 10` は距離を 10 m 単位で切り下げ、`0`、`10`、`20` のような区間の開始点にします。
9.9 m は 0 m 区間、ちょうど 10 m は 10 m 区間に入ります。0 m と 50 m の 2 地点だけに測定値があれば、結果も 0 m と 50 m の 2 行です。
途中の空区間を自動補完することはありません。

平均と一緒に最小値を取得することが重要です。10 m の中に薄い点が 1 つあっても、平均は基準内に収まることがありますが、`min_thickness` には現れます。

距離軸には時間軸専用の ROLLUP が使えないため、この集計は照会のたびに計算します。区間統計を繰り返し照会するなら、集計結果を別のテーブルに保存する方法を検討してください。

### 時間と距離の複合モデル {#combine-time-and-distance}

検査時刻と位置を併せて管理する場合は、時間軸 TAG に距離列を追加します。

```sql
-- 時間軸と位置情報を保存
CREATE TAG TABLE inspection_data (
    inspector  VARCHAR(64) PRIMARY KEY,
    time       DATETIME    BASETIME,
    distance   DOUBLE,      -- 位置を示す通常の列（軸とは別）
    thickness  DOUBLE,
    defect     SHORT
);

-- 特定の日付・距離範囲を検索
SELECT inspector, time, distance, thickness
FROM inspection_data
WHERE inspector = 'INSPECTOR-01'
  AND time BETWEEN '2024-01-01' AND '2024-01-02'
  AND distance BETWEEN 100.0 AND 200.0
ORDER BY time;
```

`BETWEEN` は両端を含むので、1 月 2 日午前 0 時の観測も条件に一致します。1 月 1 日だけを対象にするには、1 日の午前 0 時以上、2 日の午前 0 時未満で期間を指定してください。

ここでは `time` が軸で、`distance` は通常の列です。先の `pipeline_thickness` と同じ列名でも役割が異なります。そのため、距離条件は読み込み範囲を狭められず、時刻範囲で読み込んだ行を絞り込むためだけに使われます。

主な照会が「いつ」から始まるか「どこ」から始まるかで軸を選びます。両方をよく使う場合は、用途ごとにモデルを分ける方法を検討してください。

<a id="state-cache-status-modeling"></a>

<a id="model-state-and-cache-data-ref"></a>

## 状態とキャッシュのモデリング {#model-state-and-cache-data}

デバイスやセンサーの現在状態をリアルタイムに検索するキャッシュパターンです。

### 最新状態キャッシュ {#latest-state-cache}

VOLATILE に各デバイスの現在状態をキャッシュします。

```sql
-- 状態キャッシュ（VOLATILE）
CREATE VOLATILE TABLE device_status (
    device_id  VARCHAR(64) PRIMARY KEY,
    status     VARCHAR(16),
    value      DOUBLE,
    updated_at DATETIME
);

-- 状態履歴（TAG または LOG）
CREATE TAG TABLE device_status_history (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE,
    status VARCHAR(16)
);
```

### 状態更新の流れ {#state-update-flow}

次の SQL は履歴とキャッシュを個別に更新します。2 つの入力は 1 トランザクションではなく、それぞれが評価する `NOW` が同じ時刻になる保証もありません。
実際の収集では、一度決めた測定時刻を両方の経路に渡します。遅れて届いた古い値が最新のキャッシュを上書きしないよう、アプリケーションでイベント順序の判定方法と同時更新の処理を決めます。

```sql
-- 新しい測定値を受信したとき
-- 1. TAG に履歴を保存
INSERT INTO device_status_history VALUES ('DEV-01', NOW, 78.5, 'WARNING');

-- 2. VOLATILE キャッシュを更新（ON DUPLICATE KEY UPDATE）
INSERT INTO device_status VALUES ('DEV-01', 'WARNING', 78.5, NOW)
ON DUPLICATE KEY UPDATE SET status = 'WARNING', value = 78.5, updated_at = NOW;
```

### ダッシュボードのクエリ {#dashboard-queries}

```sql
-- 現在の状態が ALARM または WARNING のすべての機器
SELECT device_id, status, value, updated_at
FROM device_status
WHERE status IN ('ALARM', 'WARNING')
ORDER BY updated_at DESC;

-- 特定デバイスの最新状態
SELECT device_id, status, value, updated_at
FROM device_status
WHERE device_id = 'DEV-01';
```

両方のクエリが `DEV-01` の 1 行を返します。状態は `WARNING`、測定値は 78.5 です。

`device_status` は `device_id` が PRIMARY KEY なので機器ごとに 1 行だけです。最初のクエリは現在 ALARM または WARNING の機器の一覧、2 番目は 1 台の現在の状態 1 行を返します。履歴ではなく**現在値**です。

一度も更新されていない機器には行自体がありません。行がないことを正常と解釈せず、ダッシュボードで「未受信」として区別して表示します。

### 状態定義の参照 {#state-definition-reference}

状態コードの意味を LOOKUP で管理します。

```sql
CREATE LOOKUP TABLE status_definition (
    code    VARCHAR(16) PRIMARY KEY,
    label   VARCHAR(64),
    color   VARCHAR(16),
    severity SHORT
);

INSERT INTO status_definition VALUES ('NORMAL', '正常', 'green', 0);
INSERT INTO status_definition VALUES ('WARNING', '警告', 'yellow', 1);
INSERT INTO status_definition VALUES ('ALARM', 'アラーム', 'red', 2);

-- JOIN クエリ
SELECT d.device_id, s.label, s.color, d.value
FROM device_status d
JOIN status_definition s ON d.status = s.code
ORDER BY s.severity DESC;
```

先ほど入力した `DEV-01` の結果は `警告`、`yellow`、`78.5` です。複数の機器を表示する場合は重大度が高い順に並びます。

`status_definition` にないコードの機器は**この結果から除外されます**。新しい状態コードを追加する場合は定義テーブルも更新してください。
登録漏れを明らかにしたい場合は `LEFT OUTER JOIN` に替えてコードが一致しない行も残します。

<a id="event-log-modeling-logs"></a>

<a id="event-and-log-modeling-ref"></a>

## イベント・ログのモデリング {#event-and-log-modeling}

システムイベント、アラーム、監査ログを LOG テーブルでモデル化します。

### 階層的なイベントモデル {#hierarchical-event-model}

```sql
-- アラームイベントの LOG テーブル
CREATE LOG TABLE alarm_event (
    severity    SHORT,          -- 1=INFO, 2=WARN, 3=ERROR, 4=CRITICAL
    category    VARCHAR(32),    -- カテゴリ
    source      VARCHAR(64),    -- 発生元
    message     VARCHAR(512),
    src_ip      IPV4            -- 発生元 IP（ある場合）
);

-- システム監査用 LOG テーブル
CREATE LOG TABLE audit_log (
    user_id    VARCHAR(64),
    action     VARCHAR(32),    -- INSERT, UPDATE, DELETE, LOGIN など
    target     VARCHAR(128),   -- 対象テーブル/リソース
    detail     TEXT,           -- 詳細（全文検索対象）
    result     VARCHAR(8)      -- SUCCESS, FAILURE
);

CREATE INDEX idx_audit_detail ON audit_log(detail) INDEX_TYPE KEYWORD;
```

### アラームの集計 {#alarm-aggregation}

```sql
-- 直近 1 時間の重要度別アラーム件数
SELECT severity, COUNT(*) AS cnt
FROM alarm_event
WHERE _arrival_time >= NOW - 3600000000000
GROUP BY severity
ORDER BY severity DESC;

-- 発生元別アラーム状況（直近 24 時間）
SELECT source, COUNT(*) AS total,
       SUM(CASE WHEN severity = 4 THEN 1 ELSE 0 END) AS critical_cnt
FROM alarm_event
WHERE _arrival_time >= NOW - 86400000000000
GROUP BY source
ORDER BY total DESC;
```

両クエリとも `_arrival_time` で期間を指定します。単位はナノ秒なので、`3600000000000` が 1 時間、`86400000000000` が 24 時間です。

最初のクエリは重大度ごとの件数、2 番目はソースごとの全件数とそのうちの CRITICAL（`severity = 4`）の件数を返します。`CASE` を使って数えるので 1 回の読み込みで両方の値が得られます。

`_arrival_time` は LOG の到着時刻です。直接指定しなければサーバー時刻を使います。時刻が逆転すると、設定に応じて時刻が補正されるか入力が拒否されます。
機器でのイベント発生時刻が必要なら別の列を設けてください。2 つの時刻の違いは [_arrival_time の時刻モデル](/ja/dbms/tables/log/arrival-time-model/)を参照してください。

### ログレベルのフィルタリング {#log-level-filtering}

```sql
-- ERROR 以上を検索（直近 10 分）
SELECT _arrival_time, source, message
FROM alarm_event
WHERE severity >= 3
  AND _arrival_time >= NOW - 600000000000
ORDER BY _arrival_time DESC
LIMIT 100;
```

上のスキーマのコメントどおり、`severity >= 3` は ERROR と CRITICAL を選択します。直近 10 分間（`600000000000` ナノ秒）から新しい順に最大 100 件を返します。

`LIMIT` は並べ替えの後に適用されるので、結果は「最新の 100 件」です。期間内の全件数が必要なら同じ条件で `COUNT(*)` を別に照会します。

### 全文検索 {#full-text-search}

```sql
-- 指定キーワードを含む監査ログを検索
SELECT _arrival_time, user_id, action, target
FROM audit_log
WHERE detail SEARCH 'password'
  AND _arrival_time >= NOW - 86400000000000;
```

このクエリには上で作成した `idx_audit_detail` KEYWORD インデックスが必要です。インデックスのない列に `SEARCH` を使うとクエリが拒否されます。

`SEARCH` は索引付けされた**単語**を検索します。そのため `'password'` は `mypassword` や `passwords` には一致しません。
部分文字列を探す場合は `LIKE` を使い、KEYWORD インデックスを利用できないことを考慮します。[全文検索と KEYWORD インデックス](/ja/dbms/tables/log/text-search-keyword-index/)で違いを確認できます。

<a id="reference-master-modeling"></a>

<a id="reference-and-master-data-modeling-ref"></a>

## 参照・マスターデータのモデリング {#reference-and-master-data-modeling}

コード表、設備マスター、ユーザー情報などの参照データを LOOKUP でモデル化します。

履歴に識別子だけを保存すると、名前や場所の重複保存を減らせます。ただし現在のマスターの場所を変えると、過去履歴との結合結果も新しい場所になります。発生時に所属したラインが重要なら、有効期間を持つ変更履歴を設計するか、元の行に当時の属性を保存します。
以下の階層の参照関係は外部キーで自動検証されないため、存在しない工場・ラインコードを入力しないようアプリケーションで確認します。

### 階層的なコード体系 {#hierarchical-code-system}

```sql
-- 大分類コード
CREATE LOOKUP TABLE category_main (
    code  VARCHAR(8)  PRIMARY KEY,
    label VARCHAR(64)
);

-- 中分類コード（大分類を参照）
CREATE LOOKUP TABLE category_sub (
    code      VARCHAR(16) PRIMARY KEY,
    main_code VARCHAR(8),
    label     VARCHAR(64)
);

CREATE INDEX idx_sub_main ON category_sub(main_code);
```

### 設備階層マスター {#equipment-master-hierarchy}

```sql
-- 工場マスター
CREATE LOOKUP TABLE factory (
    factory_id VARCHAR(16) PRIMARY KEY,
    name       VARCHAR(64),
    location   VARCHAR(128)
);

-- ラインマスター（工場を参照）
CREATE LOOKUP TABLE production_line (
    line_id    VARCHAR(16) PRIMARY KEY,
    factory_id VARCHAR(16),
    name       VARCHAR(64)
);

-- 設備マスター（ラインを参照）
CREATE LOOKUP TABLE equipment (
    equip_id   VARCHAR(32) PRIMARY KEY,
    line_id    VARCHAR(16),
    equip_name VARCHAR(128),
    equip_type VARCHAR(32),
    install_dt DATETIME
);

CREATE INDEX idx_equip_line ON equipment(line_id);
CREATE INDEX idx_equip_type ON equipment(equip_type);
```

### マスターの結合クエリ {#master-data-joins}

計測テーブルに設備の識別子を保存し、工場、ライン、設備名などの属性は LOOKUP テーブルに 1 回だけ保存します。照会時は先に計測テーブルの時間範囲を絞り、設備識別子で LOOKUP テーブルを結合します。
実際の結合構文と実行計画の確認方法は [JOIN とサブクエリ](/ja/dbms/tables/tag/query-analysis/)を参照してください。

<a id="persistent-temporary"></a>

<a id="combine-persistent-and-temporary-data-ref"></a>

## 永続・一時データの組み合わせ {#combine-persistent-and-temporary-data}

永続テーブル（TAG、LOG、TRANSACTION、LOOKUP）に元データを保存し、VOLATILE に照会用キャッシュを保持するパターンです。2 つの保存経路が 1 トランザクションで処理されるとは限らないので、キャッシュの遅れと失敗後の再構築手順も設計します。

<a id="sensor-cache-create"></a>

### 元データと集計キャッシュ {#raw-data-and-aggregate-cache}

元データは永続テーブル、集計結果は VOLATILE に保存します。

```sql
-- 元データ（TAG、永続）
CREATE TAG TABLE sensor_data (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE
);

-- 集計キャッシュ（VOLATILE、一時）
CREATE VOLATILE TABLE sensor_recent_avg (
    key_id    VARCHAR(64) PRIMARY KEY,
    sensor_id VARCHAR(64),
    base_ts   DATETIME,
    avg_val   DOUBLE,
    max_val   DOUBLE,
    cnt       LONG
);
```

<a id="sensor-cache-update"></a>

### キャッシュ更新 {#cache-refresh}

キャッシュの 1 行はセンサー 1 台の直近 2 時間の統計です。`base_ts` は集計窓の境界ではなく、集計に含まれる最新の測定時刻です。毎回同じ範囲定義で計算し、完全に同じ時点の結果を比較するには、実行ごとに基準時刻を 1 回決めて使います。
以下の例は未来の測定値を除外します。結果を比較するときは各 SQL の `NOW` の代わりに同じ固定の基準時刻を渡し、下限と上限を一緒に計算します。

{{< callout type="warning" >}}
次の `DELETE` は実習用キャッシュをすべて空にします。`sensor_data` に直近 2 時間の観測がなければ、後の入力は 0 件、画面表示のクエリも 0 行です。
先に元データのセンサー名と測定時刻を確認してください。
{{< /callout >}}

```sql
-- 1 時間ごとに集計を更新
DELETE FROM sensor_recent_avg;

INSERT INTO sensor_recent_avg
SELECT name AS key_id,
       name,
       MAX(time) AS base_ts,
       AVG(value),
       MAX(value),
       COUNT(*)
FROM sensor_data
WHERE time >= NOW - 3600000000000 * 2  -- 直近 2 時間を再集計
  AND time <= NOW
GROUP BY name;
```

`INSERT ... SELECT` に `ON DUPLICATE KEY UPDATE` を付けないでください。再構築時は既存キャッシュを削除してから再ロードします。

削除と再ロードの間は、他のクエリに空または一部だけのキャッシュが見えることがあります。更新中の表示、失敗時の再試行、元データへのフォールバックをアプリケーションで定めます。
常に整合した完全な結果が必要なら、対応する切り替え・トランザクションモデルを検討します。

### ダッシュボードクエリの最適化 {#optimize-dashboard-queries}

```sql
-- 保存キャッシュを検索（元データへの切り替えはアプリケーション側）
SELECT sensor_id, base_ts, avg_val, max_val
FROM sensor_recent_avg
WHERE base_ts >= NOW - 3600000000000 * 2
  AND base_ts <= NOW
ORDER BY sensor_id, base_ts;
```

この条件は最終測定時刻が直近 2 時間に入るキャッシュ行を表示します。保存済みの平均を照会時点で再計算するわけではないので、集計自体の鮮度は更新間隔で管理します。

### 障害復旧 {#failure-recovery}

サーバーを再起動すると `sensor_recent_avg` のテーブル定義は残り、行だけが消えます。[テーブル作成](#sensor-cache-create)は初回インストール時だけ実行します。
同名で再作成すると `ERR-02024` が発生します。この節を確認するためにサーバーを再起動する必要はありません。

次の SQL は再起動後、**キャッシュが空で直近 2 時間の元データが残っている場合だけ**使います。[通常の更新](#sensor-cache-update)をすでに実行した場合は省略してください。
同じセンサーを再入力すると主キーが競合します。

```sql
-- 空のキャッシュに元データの直近 2 時間の統計を再度格納
INSERT INTO sensor_recent_avg
SELECT name,
       name, MAX(time), AVG(value), MAX(value), COUNT(*)
FROM sensor_data
WHERE time >= NOW - 3600000000000 * 2  -- 通常の更新と同じ直近 2 時間
  AND time <= NOW
GROUP BY name;
```

復旧後、センサー別の件数・平均・最新時刻を、同じ基準時刻の元データ集計と比較します。`cnt` は NULL 計測値も含む行数です。平均に使ったサンプル数が必要なら `COUNT(value)` を別列に保存します。

<a id="insert-update"></a>

<a id="insert-and-update-patterns-ref"></a>

## INSERT・UPDATE パターン {#insert-and-update-patterns}

モデルを設計するときは、どのデータを変更可能にするかを決めます。テーブル別の DML の変更条件は[データ変更ポリシー](/ja/dbms/schema-design/alter-data-mutation-policy/)、INSERT、Append、ファイル入力の選択は[データ入力とエクスポート](/ja/dbms/connect/data-input-load-export/)を参照してください。

<a id="join-metadata-design"></a>

<a id="join-and-metadata-design-ref"></a>

## JOIN・メタデータ設計 {#join-and-metadata-design}

複数タイプを組み合わせるときは次の原則を適用します。

まず結合の関係を決めます。センサーコードごとにマスターがちょうど 1 行なのか、工場ごとに同じコードが繰り返されるのかを確認してください。元の 1 行が複数のマスター行に一致すると、結果行が増えて SUM などの集計も重複する場合があります。
コードの名前だけでなく、識別範囲と型を合わせる必要があります。

1. 元の行数だけでなく、フィルター後の件数と実行計画で結合順序を検討します。
2. JOIN 列の型を合わせ、対応インデックスが使われるか確認します。
3. WHERE に時間範囲と業務条件を明示して結合行数を減らします。
4. TAG 属性を併せて読む目的なら、LOOKUP より METADATA が適切か検討します。

再現可能な結合例は [TAG のクエリと分析](/ja/dbms/tables/tag/query-analysis/)と [LOOKUP のクエリと分析](/ja/dbms/tables/lookup/query-analysis/)を参照してください。

<a id="table-types-patterns-combined-type"></a>

## 複数タイプの組み合わせ {#combined-table-types}

運用システムで複数のテーブルタイプを組み合わせる代表的な設計です。

### 製造設備の監視システム {#manufacturing-equipment-monitoring}

計測値は蓄積し続け、アラームは追記が中心で、設備情報はときどき変わり、現在値はすぐに読み取る必要があります。この 4 つの用途に合わせてテーブルの種類を分けます。

```text
┌───────────────────────────────────────────────────────────────┐
│                       設備監視システム                        │
├─────────────────────┬────────────────────┬────────────────────┤
│ TAG                 │ LOG                │ LOOKUP             │
│ sensor_data         │ alarm_event        │ equipment_master   │
│ 測定履歴            │ アラームイベント   │ 設備マスター       │
├─────────────────────┴────────────────────┴────────────────────┤
│ VOLATILE                                                      │
│ sensor_latest（最新値のキャッシュ）                           │
└───────────────────────────────────────────────────────────────┘
```

`sensor_latest` は `sensor_data` から再構築できるため VOLATILE に置きます。サーバー再起動後は空なので、起動後にキャッシュを補充する手順も設計します。

<a id="logistics-and-order-management-standard-edition-ref"></a>

### 物流・注文管理システム（Standard Edition） {#logistics-and-order-management-standard-edition}

注文は状態変更と関連変更の確定が必要なので TRANSACTION、訂正しない配送イベントは LOG、繰り返し参照する製品情報は LOOKUP に置きます。

```text
┌───────────────────────────────────────────────────────────────┐
│                       物流管理システム                        │
├─────────────────────┬────────────────────┬────────────────────┤
│ TRANSACTION         │ LOG                │ LOOKUP             │
│ orders              │ delivery_log       │ product_master     │
│ 注文管理            │ 配送イベント       │ 製品マスター       │
│ UPDATE/DELETE       │                    │                    │
├─────────────────────┴────────────────────┴────────────────────┤
│ VOLATILE                                                      │
│ order_status_cache（現在の状態のキャッシュ）                  │
└───────────────────────────────────────────────────────────────┘
```

TRANSACTION は Standard Edition 専用のため、Cluster Edition ではこの組み合わせをそのまま使えません。代替は [タイプの選択](/ja/dbms/schema-design/table-types-selection-type/#selection-decision)にあります。

### パターンのまとめ {#pattern-summary}

| 役割 | 推奨タイプ | 理由 |
|------|---------|------|
| 高頻度の計測履歴 | TAG | 同じタグの繰り返し観測、区間集計 |
| イベント・アラームログ | LOG | 追記専用、到着時刻を自動記録 |
| リレーショナル業務（UPDATE/DELETE） | TRANSACTION | SELECT/INSERT/UPDATE/DELETE 対応 |
| 参照・コード情報 | LOOKUP | 主キー（PK）による識別、一般条件での UPDATE/DELETE、永続保存 |
| リアルタイム状態キャッシュ | VOLATILE | キーごとの更新と元データの再ロード |

---

### 関連項目 {#related-pages}

- [SELECT の GROUP BY と集計](/ja/dbms/sql/syntax/select-syntax/)
- [運用と設定](/ja/dbms/operations/admin/)
