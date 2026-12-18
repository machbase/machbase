---
type: dbms-v2
title: 1 行の意味と 2 つの時刻
weight: 10
toc: true
original: /ja/dbms/core-concepts/concepts/
description: 同じセンサーでも測定記録と接続状態は別の行で管理します。名前、時刻、単位を基準に両者の違いを確認します。
---

{{< dbms_since >}}

## 測定順と到着順が入れ替わる例 {#when-readings-arrive-out-of-order}

| 機器の測定時刻 | サーバー受信時刻 | 温度 | 解釈 |
|---|---|---:|---|
| 10:00:00 | 10:00:01 | 31 | 最初の観測 |
| 10:00:20 | 10:00:21 | 34 | 機器で最後に測定 |
| 10:00:10 | 10:00:25 | 35 | 転送が遅れ最後に受信 |

機器の最新状態は 34°C ですが、**最後に届いたメッセージ**は 35°C です。温度の推移には機器の時刻を使い、送信遅延は 2 つの時刻の差で調べます。再送できるアプリでは、時刻に加えて送信元の連番も残すと役立ちます。

<a id="time-series"></a>

## 時系列データを理解する {#understanding-time-series-data}

時系列データは、時間に沿った観測やイベントの記録です。温度計測、約定履歴、サービスエラーログなどが 代表例です。一定間隔でもイベント発生時だけでも収集できます。保存順序と発生順序が同じとは限りません。

### 1 行の意味と識別子 {#what-a-row-means-and-how-to-identify-it}

温度履歴の 1 行を「ある時刻に 1 つのセンサーで測定した値」と決めたら、センサー識別子、測定時刻、測定値が必要です。識別子で値の出所を区別し、時刻を基準に変化の順序を判断します。

複数センサーが同じ時刻に測定できるため、時刻だけでは行を一意に識別できません。同じセンサーの 同じ時刻のデータも再送されることがあります。重複を許すか、排除するか、別のイベント番号を設けるかを 決めてください。TAG の `PRIMARY KEY` はタグを識別し、関係型テーブルの行キーのように 各計測行の名前を一意にするものではありません。重複処理は [TAG テーブルの運用](/ja/dbms-v2/tables/tag/operations-lifecycle/)で確認します。

### 値、単位、品質 {#values-units-and-quality}

数値だけでは単位や意味は分かりません。同じ `23.5` でも温度、圧力、電圧は別のデータです。タグ定義やマスターデータで単位と測定場所を管理し、同じ系列内で値の意味が変わらないようにします。

`NULL` と `0` も区別します。機器が 0 を測定した場合と、測定に失敗して値が不明な場合は異なります。必要に応じて品質や状態を別の列に記録します。収集されなかった区間には行自体がない場合もあるため、値が NULL の行とも区別します。

`AVG` などの集計では通常 NULL を除きます。欠測値をすべて 0 で埋めたり、異なる単位を一緒に集計したりすると結果が変わります。各集計関数の NULL の扱いは[関数リファレンス](/ja/dbms-v2/sql/functions/functions-full/)で確認してください。

### 時系列ワークロードの特徴 {#time-series-workload-characteristics}

多くの時系列システムは、新しい行を継続的に入力し、特定対象の時間範囲を検索します。 最新値の監視と長期間の統計分析を併用することもあります。これらのパターンが、追記型の入力、 範囲検索、ROLLUP を使う理由です。

ただし、過去データが常に不変とは限りません。機器時計の誤り、センサー補正、重複収集で修正が 必要になることがあります。最新より古いデータを頻繁に読む業務もあります。実際の入力・検索・ 修正パターンを測定して設計してください。

### テーブルタイプの役割 {#table-type-roles}

| テーブルタイプ | 概念上の役割 |
|---|---|
| TAG | タグ名と、時間軸または距離軸の一方で管理する測定履歴 |
| LOG | 新しい記録を追記し続けるイベントとログ |
| TRANSACTION | トランザクションと行単位の変更を必要とする業務データ |
| LOOKUP | メモリに読み込んで参照する永続的な参照データ |
| VOLATILE | 再起動後に再生成できる共有インメモリ状態 |

履歴と参照データを分けると、全計測行に設備名や場所を繰り返し保存する必要が減ります。 ただし、最新の参照データを過去履歴に結合すると、結果にも現在の名前や場所が表示されます。 発生時点の情報が必要なら、イベントとともに保存するか、参照データの変更履歴を別途設計します。

<a id="differences-rdbms"></a>

### 関係型業務モデルと時系列モデル {#relational-business-models-and-time-series-models}

関係型モデルと時系列モデルは相互に排他的ではありません。関係型 DBMS でも時系列を保存し、 インデックス・パーティション・集計を利用できます。Machbase もテーブル、SQL、結合、関係型データの 変更機能を提供します。製品名ではなく主なワークロードを基準に比較してください。

| 観点 | 関係型業務データの例 | 時系列履歴の例 |
|---|---|---|
| 1 行が表すもの | 注文 1 件の現在の状態 | センサーの測定 1 件またはイベント 1 件 |
| 変更パターン | キーで見つけた行の更新・削除 | 新規レコードの追加と必要範囲の修正・削除 |
| クエリパターン | キー検索、条件検索、業務テーブルの結合 | 対象・時間範囲の検索、推移、区間統計 |
| 整合性要件 | 複数変更をまとめて確定または取り消す | 欠測・重複・遅延入力と参照可能時点を管理 |
| 保持設計 | 業務ライフサイクルと変更履歴 | 元データの解像度、集計周期、保持期間 |

LOG・TAG の保存・入力特性を TRANSACTION・LOOKUP・VOLATILE にそのまま適用しないでください。 最終的な選択は[テーブルタイプの選択](/ja/dbms-v2/schema-design/table-types-selection-type/)と [データ変更ポリシー](/ja/dbms-v2/schema-design/alter-data-mutation-policy/)で確認します。

<a id="write-oriented-append-only"></a>

## 書き込み中心のワークロードと append-only モデル {#write-oriented-workloads-and-the-append-only-model}

append は既存値を上書きせず、新しい行を追加する方式です。例えば設備状態が `RUNNING` から `STOPPED` に変わった際にイベントを追加すると、以前の状態と遷移時刻を保持できます。 現在状態を直接参照するテーブルと、変更履歴を保存するテーブルを分けて運用することもできます。

### テーブルタイプと変更モデル {#table-types-and-change-models}

LOG は追記型の履歴テーブルで、一般的な行 `UPDATE` をサポートしません。TAG は計測履歴を追加し、 対応する条件と Edition の範囲で DATA 値を補正できます。タグ名や時間軸まで任意に変更する 一般的な行更新とは異なります。

TRANSACTION は関係型 DML と明示的トランザクションを提供し、LOOKUP・VOLATILE は参照データや 状態の変更に使います。すべてのテーブルタイプが同じ変更機能を持つと考えず、 [データ変更ポリシー](/ja/dbms-v2/schema-design/alter-data-mutation-policy/)を確認してください。

追記型設計は、継続入力と過去行の任意更新を併用する場合の競合を減らせます。ただし DBMS 内部の 同期や障害復旧処理がすべてなくなるわけではありません。保存構造だけでロック不要や特定の スループットを保証することはできません。

### SQL 入力と SDK Append {#sql-input-and-sdk-append}

SQL `INSERT` は SQL 文で値を入力し、実行結果を確認する経路です。SDK Append は継続収集のために 複数行を転送する入力 API です。バッファリング、転送、エラー確認、終了処理は各 SDK の仕様に従います。

アプリケーションのバッファへ入れた時点、サーバーが処理した時点、障害後も復旧できる時点は異なります。 LOG・TAG の Append は TRANSACTION テーブルの明示的トランザクションで `ROLLBACK` する対象ではありません。 TRANSACTION への Append のトランザクション参加とエラー処理は、使用する SDK の仕様を確認します。 入力確認と再試行は[データの入力とエクスポート](/ja/dbms-v2/connect/data-input-load-export/) を参照してください。

### 修正、スキーマ変更、保持 {#corrections-schema-changes-and-retention}

誤った LOG イベントに訂正イベントを追加すると履歴を残せます。削除後に再入力する場合は、LOG で削除できる時間範囲と入力順を先に確認します。任意の 1 行だけを削除できるとは限りません。TAG の値を訂正する場合は [TAG データ訂正の設計](/ja/dbms-v2/tables/tag/tag-data-update-correction/#design-correction-tag)に従います。

列の追加・削除と型変更も別の機能です。LOG・TAG のすべてのスキーマ変更が禁止されているわけではなく、 タイプと DATA・METADATA 領域によってサポート範囲が異なります。 [DDL 構文](/ja/dbms-v2/sql/syntax/ddl-syntax/)を確認してから実施します。

元データの追記を続けると保存領域が増えます。元データの保持期間と ROLLUP 統計の目的は別々に定めてください。 集計を作成しても元データは削除されません。

<a id="time-model-arrival-time"></a>

## 時間モデルと _arrival_time {#time-models-and-arrival-time}

### 発生時刻と受信時刻 {#event-time-and-arrival-time}

発生時刻は機器が計測した、またはイベントが発生した時刻です。受信時刻は DBMS がレコードを受け取った時刻です。 09:00 の計測値をネットワーク復旧後の09:05に受信すると、差は5分です。計測の推移には発生時刻、 収集遅延の分析には両方の時刻の比較が必要です。

時刻の精度、タイムゾーン、時計の正確さも区別します。ナノ秒を表現できても、センサーの時計が ナノ秒単位で正確とは限りません。DATETIME 文字列の解釈や表示に使うタイムゾーンは [タイムゾーン設定](/ja/dbms-v2/reference/configuration/configuration-timezone/)を参照してください。

### LOG テーブルの `_arrival_time` {#the-log-table-s-arrival-time}

LOG には `_arrival_time` DATETIME 列が自動追加されます。値を省略する通常の入力ではサーバー受信時刻を 記録します。別途発生時刻が必要なら、一般の DATETIME 列を定義します。

```sql
CREATE LOG TABLE device_events (
    device_id VARCHAR(20),
    event_time DATETIME,
    status VARCHAR(20)
);
```

`_arrival_time` を明示する入力経路もあるため、この列が常に実際の受信時刻を表すとは限りません。 明示入力の時刻順序と制約は [LOG の時間モデル](/ja/dbms-v2/tables/log/arrival-time-model/)を確認します。

```sql
SELECT device_id, event_time, status
FROM device_events
WHERE _arrival_time >= TO_DATE('2026-07-03 09:00:00', 'YYYY-MM-DD HH24:MI:SS')
  AND _arrival_time <  TO_DATE('2026-07-03 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
ORDER BY _arrival_time;
```

上でテーブルを作成しただけなら結果は 0 行です。[LOG 入力実習](/ja/dbms-v2/getting-started/quick-start/#store-and-read-one-event)のようにデータを入れ、実際の `_arrival_time` の範囲を照会するときは、次の説明に従って開始時刻と終了時刻を変更します。

開始を含み終了を除く `[開始, 終了)` を使うと、連続する区間の境界行を二重に数えるのを防げます。`BETWEEN` は両端を含むため、目的に合わせて選んでください。LOG の `DURATION` は `_arrival_time` を基準に範囲を制限します。

### TAG テーブルの BASETIME 列 {#the-tag-table-s-basetime-column}

時間軸 TAG テーブルでは、`BASETIME` 属性を持つ DATETIME 列へアプリケーションが時刻を入力します。 LOG の自動 `_arrival_time` 列は使用しません。

```sql
CREATE TAG TABLE sensor_values (
    name VARCHAR(128) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO sensor_values
VALUES ('temp_sensor_01',
        TO_DATE('2026-07-03 08:55:00', 'YYYY-MM-DD HH24:MI:SS'),
        23.1);
```

この例の `name` はセンサー、`time` は計測時刻、`value` は計測値です。`SUMMARIZED` は ROLLUP などの統計機能が使用する代表的な数値列を指定します。テーブルを作成するだけで 必要なすべての周期の集計が作られるわけではありません。

TAG には時間の代わりに数値軸を使う BASE DISTANCE モデルもあります。距離・位置に沿った計測では このモデルを検討しますが、時間軸専用の関数やポリシーをそのまま適用してはいけません。 [TAG スキーマ](/ja/dbms-v2/tables/tag/table-structure-schema/)で軸別の規則を説明します。

### 2 つの時間モデルの比較 {#compare-the-two-time-models}

| 項目 | LOG | 時間軸 TAG |
|---|---|---|
| 特殊な時刻列 | 自動生成される `_arrival_time` | 宣言した `BASETIME` 列 |
| 入力時刻の意味 | 通常はサーバー時刻、明示入力時は指定値 | アプリケーションが指定する時刻 |
| 別の発生時刻 | 一般の DATETIME 列に保存可能 | BASETIME を発生時刻として使用可能 |
| 主な設計課題 | どのイベントとフィールドを検索するか | どのタグのどの範囲を分析するか |

発生時刻が必要なだけで LOG を除外する必要はありません。時刻の意味に加え、タグ構造、検索・集計、 更新・削除条件でテーブルを選んでください。LOOKUP・VOLATILE・TRANSACTION の DATETIME は一般列であり、 LOG・TAG の特殊な時間軸機能は自動付与されません。

行の保存順序と結果の表示順序も区別します。順序が重要なら `ORDER BY` を明示し、 同じ時刻の行まで区別する場合は追加のソートキーを指定します。

## 状態と日時の区別 {#model-status-and-time}

{{< dbms_since "v9.0.0" >}}

稼働状態は BOOLEAN、製造日は DATE、毎日の開始時刻は TIME を使います。予約の現地日時は TIMESTAMP WITHOUT TIME ZONE、測定した瞬間は DATETIME に保存します。

[型の範囲と制約](/ja/dbms-v2/sql/types/)
