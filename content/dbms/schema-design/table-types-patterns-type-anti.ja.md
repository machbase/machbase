---
type: dbms
title: テーブルの選択ミスを見つける
weight: 40
toc: true
description: キーの重複、不要なテーブルの増加、再起動時の設定消失を実際のスキーマに照らして解決します。
nextstep: schema-design/patterns-modeling
aliases:
  - /dbms/data-modeling-table-design/table-types-patterns-type-anti/
  - /dbms-9.0/data-modeling-table-design/table-types-patterns-type-anti/
---

{{< dbms_since >}}

スキーマを点検するときは、問題を検出できそうな入力をもう 1 件試してください。マスターテーブルの最初の行は正常でも、同じセンサーから 2 回目の測定値が届いたときにキーが衝突することがあります。

| 確認した症状 | 点検対象 | 修正方法 |
|---|---|---|
| 2 件目の測定からキーが重複 | [LOOKUP に履歴を保存](#high-frequency-lookup) | TAG の履歴と最新値のキャッシュを分離 |
| 機器を追加するたびに DDL を実行 | [センサーごとにテーブルを追加](#per-sensor-create) | 同じ測定単位はタグ名で区別 |
| イベントごとに新しいタグを登録 | [データ特性とテーブルの種類](#table-types-selection-type-wrong) | 同じ対象を繰り返し観測するか確認 |
| 再起動後にしきい値が消える | [VOLATILE に設定を保存](#storage-persistent-volatile) | 永続的なマスターテーブルを用意してキャッシュを再構築 |
| 元の観測値と業務変更を同じ方法で処理 | [TRANSACTION に元の履歴を蓄積](#time-series-storage-misuse-rdb) | 区間照会のデータとトランザクションが必要なデータを分離 |

問題のある設計と代替 SQL は比較用です。既存の業務テーブルにはそのまま適用せず、名前が未使用の専用の実習用 DB で必要な例だけを選んでください。

<a id="high-frequency-lookup"></a>

<a id="unbounded-history-in-lookup-ref"></a>

## LOOKUP に無制限の履歴を蓄積 {#unbounded-history-in-lookup}

### 問題 {#problem}

問題は検索頻度ではなく、増え続ける計測履歴を LOOKUP に保存する設計です。LOOKUP は全行とインデックスをメモリに保持するため、長期履歴が増えるほどメモリ負荷も増えます。
小さな参照データをキーで繰り返し検索する用途には適しています。

### アンチパターンの例 {#anti-pattern-example}

最後の入力の失敗を確認する例です。最初の 25.3 は保存され、2 番目の 25.5 はキー `TEMP-01` が重複するので `ERR-01418` で拒否されます。成否を確認するため 1 文ずつ実行してください。

```sql
-- 不適切な設計例（センサーの測定値を LOOKUP に保存）
CREATE LOOKUP TABLE sensor_data_wrong (
    sensor_id  VARCHAR(64) PRIMARY KEY,
    value      DOUBLE,
    ts         DATETIME
);

-- sensor_id が主キー（PK）なのでセンサーごとに現在の 1 行のみを保存
-- 履歴を追加すると同じ PK と競合する
INSERT INTO sensor_data_wrong VALUES ('TEMP-01', 25.3, NOW);
INSERT INTO sensor_data_wrong VALUES ('TEMP-01', 25.5, NOW);  -- PK 重複エラー
```

### 適切なパターン {#correct-pattern}

タグ別の計測履歴の収集・クエリが中心なら TAG を検討します。LOOKUP でも計測ごとに別キーを付けられますが、全履歴がメモリに常駐するコストは残ります。
最新値キャッシュは、性能上必要で元データから復旧できる場合に VOLATILE で追加します。TAG の最新値クエリで要件を満たすなら別キャッシュは不要です。

```sql
-- 適切な設計例（履歴を TAG に保存）
CREATE TAG TABLE sd_sensor_history (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE
);

-- 最新値キャッシュは VOLATILE
CREATE VOLATILE TABLE sensor_latest (
    sensor_id VARCHAR(64) PRIMARY KEY,
    value     DOUBLE,
    updated_at DATETIME
);
```

### 結果 {#result}

| | アンチパターン（LOOKUP） | 適切な設計（TAG） |
|-|-----------------|-----------------|
| 同じセンサーキーで履歴を蓄積 | X（例のセンサーキーが 1 行を識別） | O（1 つのタグ名に複数の測定行を保存） |
| 継続入力の経路 | 行識別子中心 | 時系列 Append API を利用可能 |
| 時間範囲クエリ | 一般条件検索 | タグ・時間軸の検索 |

<a id="per-sensor-create"></a>

## センサー別にテーブルを作成 {#one-table-per-sensor}

### 問題 {#problem-2}

センサー（タグ）ごとにテーブルを作ると、センサー数に応じて DDL、権限、クエリ対象が増え、運用コストが高くなります。

### アンチパターンの例 {#anti-pattern-example-2}

```sql
-- 不適切な設計例（センサーごとにテーブルを作成）
CREATE TAG TABLE sensor_temp_01 (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
CREATE TAG TABLE sensor_temp_02 (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
CREATE TAG TABLE sensor_temp_03 (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
-- ... 10,000 センサーなら 10,000 テーブル
```

### 問題点 {#consequences}

| 問題 | 説明 |
|------|------|
| 管理の複雑化 | テーブル数だけ DDL を管理 |
| クエリの複雑化 | センサー間集計に複数テーブルの結合が必要 |
| メタデータの増加 | システムカタログの負荷 |
| 新センサー追加 | 毎回 DDL が必要 |

### 適切なパターン {#correct-pattern-2}

センサー名を PRIMARY KEY にした 1 つの TAG テーブルに、すべてのセンサーデータを保存します。

これは同じ列構造・権限・保持ポリシーを共有するセンサー群に適用します。単位、スキーマ、アクセス権限、保持期間を個別管理するなら、テーブルを分けるのが適切な場合もあります。
センサー数そのものを分割基準にしないことが重要です。

```sql
-- すべての温度センサーを 1 つのテーブルにまとめる
CREATE TAG TABLE sd_temperature (
    name   VARCHAR(128) PRIMARY KEY,
    time   DATETIME     BASETIME,
    value  DOUBLE
);

-- すべてのセンサーデータを同じテーブルに入力
INSERT INTO sd_temperature VALUES ('TEMP-01', NOW, 23.5);
INSERT INTO sd_temperature VALUES ('TEMP-02', NOW, 24.1);
INSERT INTO sd_temperature VALUES ('TEMP-10000', NOW, 22.9);
```

### 利点 {#benefits}

- 新センサー追加に DDL が不要。新しいタグ名で INSERT するだけ。
- センサー間の集計が容易。
- 運用管理対象を削減。

<a id="table-types-selection-type-wrong"></a>

## 不適切なタイプ選択 {#incorrect-table-type}

データの特性に合わないタイプ選択の代表例です。

### アンチパターン 1 · イベントログを TAG に保存 {#anti-pattern-1-event-logs-in-tag}

```sql
-- 不適切な例（イベントログを TAG に保存）
CREATE TAG TABLE error_log_wrong (
    name   VARCHAR(256) PRIMARY KEY,  -- イベント内容がタグ名になる
    time   DATETIME     BASETIME,
    level  SHORT
);
-- イベントごとに一意な名前を付けるとタグ数が急増
```

**適切な設計** · LOG テーブルを使います。

```sql
CREATE LOG TABLE error_log (
    level   SHORT,
    msg     VARCHAR(512),
    src     VARCHAR(128)
);
```

### アンチパターン 2 · センサーの測定値を LOG に保存 {#anti-pattern-2-sensor-readings-in-log}

LOG にセンサー値を保存すること自体は誤りではありません。問題は、タグ別の計測時刻集計が必要なのに、実際の計測時刻を省いて受信時刻だけを残すことです。
複数項目の設備イベント検索が中心なら LOG が適する場合もあります。

```sql
-- 計測時刻が必要な要件には不十分なスキーマ
CREATE LOG TABLE sensor_wrong (
    sensor_id VARCHAR(64),
    value     DOUBLE
    -- 測定時刻がなく、サーバーの到着時刻だけを自動保存
);
```

**適切な設計** · TAG テーブルを使います。

```sql
CREATE TAG TABLE sensor_measurements (
    name  VARCHAR(64) PRIMARY KEY,
    time  DATETIME    BASETIME,
    value DOUBLE
);
```

### アンチパターン 3 · 大量の履歴を LOOKUP に保存 {#anti-pattern-3-large-histories-in-lookup}

```sql
-- 不適切な例（トランザクションが必要な注文履歴を LOOKUP に保存）
CREATE LOOKUP TABLE order_history_wrong (
    order_id LONG PRIMARY KEY,
    customer VARCHAR(64)
    -- 全行・インデックスのメモリと明示的トランザクション要件を確認
);
```

**適切な設計** · TRANSACTION テーブルを使います。

```sql
CREATE TRANSACTION TABLE sd_order_state (
    order_id  LONG,
    customer  VARCHAR(64),
    item_id   INTEGER,
    amount    DOUBLE,
    status    VARCHAR(16)
);
-- UPDATE/DELETE/SELECT をすべてサポート
UPDATE sd_order_state SET status = 'SHIPPED' WHERE order_id = 1001;
```

上の例はテーブルを作成しただけで注文 1001 がないため、**変更件数は 0** です。実際に値が変わる様子は[発送状態の変更](/ja/dbms/tables/transaction/data-input-mutation/)を実行して確認してください。

単一の状態変更には LOOKUP も対応します。ここで TRANSACTION を検討する理由は、注文履歴の増加と一緒に確定する処理があることです。LOOKUP は履歴全体をメモリに読み込み、明示的なトランザクションには参加できないので、注文状態と部品在庫の変更を[まとめて確定または取り消す](/ja/dbms/tables/transaction/transaction/)必要がある場合には適しません。

上のスキーマには `order_id` にキーやインデックスがないため、この UPDATE は全行を走査します。実際の設計では、条件に使う列に PRIMARY KEY やインデックスを置いてください。
選択の基準は [インデックスと性能](/ja/dbms/tables/transaction/index-performance/)にあります。

### アンチパターン 4 · 時系列データを TRANSACTION に保存 {#anti-pattern-4-time-series-in-transaction}

TRANSACTION も時間列と Append API を使用できますが、TAG 専用の時間軸ストレージや ROLLUP はありません。リレーショナルな変更より計測履歴の収集・集計が中心なら TAG を検討します。
詳細は [時系列に TRANSACTION を誤用](/ja/dbms/schema-design/table-types-patterns-type-anti/#time-series-storage-misuse-rdb)を参照してください。

<a id="storage-persistent-volatile"></a>

## VOLATILE を永続保存に使用 {#volatile-as-persistent-storage}

### 問題 {#problem-3}

永続的に保持する必要があるデータを VOLATILE に保存するパターンです。

### アンチパターンの例 {#anti-pattern-example-3}

```sql
-- 不適切な例（重要な設定を VOLATILE に保存）
CREATE VOLATILE TABLE critical_config (
    key_name VARCHAR(64) PRIMARY KEY,
    value    VARCHAR(256)
);

INSERT INTO critical_config VALUES ('license_key', 'XXXX-XXXX-XXXX');
INSERT INTO critical_config VALUES ('max_connections', '1000');
-- サーバー再起動ですべての設定が消失
```

### 問題点 {#consequences-2}

- サーバー停止時や再起動時に VOLATILE の行は消失します。テーブル定義は残ります。
- プロセスが終了する障害でもメモリ内データを復旧できないため、唯一の元データを VOLATILE に保存するとデータ損失につながります。

### 適切なパターン {#correct-pattern-3}

永続的に必要なデータは LOOKUP または TRANSACTION に保存します。

```sql
-- 適切な例（設定を LOOKUP テーブルに保存）
CREATE LOOKUP TABLE app_config (
    key_name VARCHAR(64) PRIMARY KEY,
    value    VARCHAR(256)
);

INSERT INTO app_config VALUES ('max_connections', '1000');
-- 再起動後もデータを保持
```

### VOLATILE の適切な用途 {#appropriate-volatile-uses}

VOLATILE には再起動後に再構築または破棄できるデータを保存します。クエリのキャッシュのほか、保持期間が明確なジョブの状態も格納できます。業務上必ず保存すべき結果はメモリだけに置かないでください。

| 適切 | 不適切 |
|------|--------|
| センサー最新値キャッシュ | 元のトランザクションデータ |
| リアルタイム集計結果 | 重要な設定値 |
| セッションの一時状態 | 監査ログ |
| ダッシュボードキャッシュ | ユーザー情報 |

<a id="time-series-storage-misuse-rdb"></a>

## 時系列に TRANSACTION を誤用 {#misusing-transaction-for-time-series}

### 問題 {#problem-4}

センサーや IoT の計測値のように継続して発生する時系列を TRANSACTION テーブルに保存するパターンです。リレーショナルな更新が不要な場合、TAG のタグ名と時間軸や ROLLUP を利用できないため、これらの機能を必要とする照会や運用要件に合わないことがあります。
一方、測定値の登録とほかの業務変更を 1 トランザクションにまとめる場合は TRANSACTION を選ぶ理由があります。

### アンチパターンの例 {#anti-pattern-example-4}

```sql
-- 不適切な例（センサーの時系列を TRANSACTION に保存）
CREATE TRANSACTION TABLE sensor_timeseries (
    sensor_id VARCHAR(64),
    ts        DATETIME,
    value     DOUBLE,
    unit      VARCHAR(16)
);
```

### 問題点 {#consequences-3}

| 問題 | 説明 |
|------|------|
| 入力の意味が不一致 | リレーショナルトランザクション不要の値にもリレーショナル書き込みを使用 |
| TAG の時間軸がない | TAG の BASETIME 検索構造を利用できない |
| 集計機能の違い | TAG 専用 ROLLUP を利用できない |

### 適切なパターン {#correct-pattern-4}

センサー計測は TAG に保存します。

```sql
-- 適切な例（TAG テーブルを使用）
CREATE TAG TABLE sensor_history (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE,
    unit   VARCHAR(16)
);

-- Append API の高速バッファで大量入力可能
-- 時間単位集計と TAG 専用最適化を利用可能
SELECT name, DATE_TRUNC('hour', time, 1) AS hour, AVG(value), MAX(value)
FROM sensor_history
WHERE time >= NOW - 86400000000000
GROUP BY name, hour;
```

空の `sensor_history` では結果も 0 行です。データがあればタグと正時を基準にグループ化し、測定値のない時間帯は省略します。たとえば昨日の 10 時 30 分から今日の 10 時 30 分までを読むと、両端が別々の時間帯にかかるので最大 25 区間になることがあります。
上の SQL は下限だけを指定します。未来の時刻の入力を除くには上限も指定してください。

`time` が `BASETIME` 軸であるため、期間の条件が読み取る範囲を直接狭めます。同じクエリを繰り返すなら時間単位の ROLLUP を作っておけますが、ROLLUP は自動では使われず、照会で `rollup()` を明示する必要があります。
詳しくは [ROLLUP の概要と使用基準](/ja/dbms/tables/rollup/overview-use-criteria/)にあります。

### TRANSACTION が適する場合 {#when-transaction-is-appropriate}

TRANSACTION は注文、在庫、設備履歴などリレーショナルな業務データに使います。時間列があっても UPDATE/DELETE が必要な業務履歴には TRANSACTION、変更せず蓄積する高頻度計測には TAG を選びます。

## 意味の異なる値を同じ統計で集計 {#aggregating-values-with-different-meanings}

スキーマが一致しても、単位や行の意味が違えば単純には集計できません。累積電力量（kWh）の平均は消費電力（kW）を示しません。複数区間の平均を単純に平均した値は、全標本の平均と異なる場合があります。
NULL を 0 で埋めると、測定の失敗が正常な 0 に変わってしまいます。

型を決めるときは単位、サンプル数、品質規則も記録します。区間の統計を再集計するには合計や有効件数など必要な統計を保持します。元データを削除する前に将来の分析で必要な分解能を確認します。
