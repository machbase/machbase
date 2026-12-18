---
type: dbms-v2
title: "V$ROLLUP で集計の遅れを調べる"
weight: 30
toc: true
original: /ja/dbms/reference/system-catalog/vrollup/
description: "原データ、下位の集計、処理位置を確認し、新規入力の反映待ちか、過去の訂正に伴う再集計が必要かを判断します。"
nextstep: tables/rollup/ingestion-control-rollup
---

リアルタイム画面では最新の温度が見えても、時間別レポートは空です。まず、実際の測定値が入った **元テーブル** と、レポートが選択した **集計ジョブ** を区別してください。

{{< dbms_since >}}

{{< v2-path "集計が追い付かない場合" "元の名前" "DB と所有者" "ジョブごとの稼働状態" "入力元ごとの処理位置" "元データと結果の照合" >}}

### 元テーブル名で照会する {#query-by-source-name}

9.0 で[集計制御の実習](/ja/dbms-v2/tables/rollup/ingestion-control-rollup/)のテーブルを使う例です。実習テーブルを作成していないか、すでに削除していれば 0 行です。その場合は `CH6_CONTROL` を実際の元テーブル名に置き換えて確認してください。

```sql
SELECT database_name, owner_name, rollup_name, root_table,
       source_table, rollup_table, ext_type, enabled, run_state,
       interval_time, wakeup_interval, end_rid
FROM v$rollup
ORDER BY database_name, owner_name, rollup_name, source_table;
```

```sql
SELECT database_name, rollup_name, root_table, source_table,
       ext_type, enabled, run_state, end_rid
FROM v$rollup
WHERE root_table = 'CH6_CONTROL'
ORDER BY database_name, rollup_name, source_table;
```

| 観測した内容 | 意味と次の確認 |
|---|---|
| 同じ `ROLLUP_NAME` が複数行に表示される | 入力元のパーティションごとに状態が異なる場合があります。`SOURCE_TABLE` 別に比較し、名前だけでジョブの重複と判断しないでください。 |
| `ENABLED=0` | 無効な状態です。保守のために停止したジョブかを先に確認します。 |
| `ENABLED=1`, `RUN_STATE=S` | 次の周期を待っている場合があります。`LAST_WAKEUP_TIME` と処理位置の変化を一緒に確認します。 |
| 元の行を追加したのにレポートに出ない | [制御と処理の完了](/ja/dbms-v2/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup)で各階層の処理位置を確認します。 |
| 過去の値だけを直しても集計が変わらない | 未処理の行がなくても過去の集計は変わらない場合があります。[再構築の対象とバケット境界](/ja/dbms-v2/tables/rollup/rollup-rebuild/)を照合してください。 |

1 回の照会だけでは傾向を判断しにくいため、時間を置いて同じ入力元を再度照会してください。[元データと集計の照合](/ja/dbms-v2/cookbook/energy-rollup/)でサンプルも比較します。

## 列の詳細 {#column-details}

| 列名 | 型 | 説明 |
|----------|------|------|
| `DATABASE_ID` | ULONG | 論理データベース識別子 |
| `DATABASE_NAME` | VARCHAR | 論理データベース名 |
| `TABLESPACE_ID` | LONG | 物理テーブルスペースの識別子 |
| `ID` | INTEGER | ROLLUP ジョブ ID |
| `USER_ID` | INTEGER | 所有者の識別子 |
| `OWNER_NAME` | VARCHAR | 所有者名 |
| `ROLLUP_NAME` | VARCHAR | Rollup ジョブ名 |
| `ROLLUP_TABLE` | VARCHAR | Rollup 結果の保存先テーブル名 |
| `ROOT_TABLE` | VARCHAR | 階層の起点となる元 TAG の名前 |
| `SOURCE_TABLE` | VARCHAR | このジョブが直接読む入力元。TAG パーティションや下位 ROLLUP など |
| `EXT_TYPE` | UINTEGER | 0 は通常、1 は EXTENSION、2 は Custom |
| `PREDICATE` | VARCHAR | 条件付き ROLLUP のフィルターまたは Custom の SELECT 本文 |
| `END_RID` | LONG | 対象の入力元で処理済みの位置。時刻や待ち時間の秒数とは別 |
| `COLUMN_NAME` | VARCHAR | 集計対象の列名 |
| `INTERVAL_TIME` | ULONG | データの集計間隔（ミリ秒） |
| `WAKEUP_INTERVAL` | ULONG | Rollup ジョブの実行間隔（ミリ秒） |
| `LAST_WAKEUP_TIME` | DATETIME | ジョブが最後に待機を解除した時刻 |
| `NEXT_WAKEUP_TIME` | DATETIME | 次回の実行予定時刻 |
| `ENABLED` | INTEGER | 有効フラグ（1 は有効、0 は無効） |
| `LAST_ELAPSED_MSEC` | DOUBLE | 直前の実行の所要時間（ミリ秒） |
| `RUN_STATE` | VARCHAR | スレッドの状態（I は初期化、S は待機、R は実行中） |

たとえば `INTERVAL_TIME=60000` と `WAKEUP_INTERVAL=10000` は 1 分区間の統計を 10 秒ごとに処理する設定です。10 秒ごとに結果が 1 行ずつ出るという意味ではありません。[3 種類の間隔の比較](/ja/dbms-v2/tables/rollup/#three-intervals-to-distinguish)で照会区間も確認してください。

## RUN_STATE の値 {#run-state-values}

| 値 | 説明 |
|----|------|
| `I` | 初期化中（Initializing） |
| `S` | 次回の実行を待機中（Sleeping） |
| `R` | 実行中（Running） |

## SQL 例 {#sql-examples}

```sql
-- 全Rollupジョブの状態確認
SELECT rollup_name, rollup_table, source_table, column_name,
       interval_time, wakeup_interval, enabled, last_elapsed_msec, run_state
  FROM v$rollup
 ORDER BY rollup_table;

-- 最後の実行時刻の確認
SELECT rollup_name, rollup_table, last_wakeup_time, last_elapsed_msec, run_state
  FROM v$rollup;

-- 無効になっているRollupの確認
SELECT rollup_name, rollup_table, source_table, enabled
  FROM v$rollup
 WHERE enabled = 0;

-- 実行に時間がかかるRollupの確認
SELECT rollup_name, rollup_table, wakeup_interval, last_elapsed_msec,
       last_elapsed_msec * 100.0 / wakeup_interval AS usage_ratio
  FROM v$rollup
 WHERE last_elapsed_msec > 0
   AND wakeup_interval > 0
 ORDER BY last_elapsed_msec DESC;
```

最後の照会の `usage_ratio` は処理時間と実行周期の比率です。100 を超える場合は直前の処理時間が実行周期より長かったことを示します。この比率だけでは欠落行数や特定センサーの遅延時間はわかりません。

## 注意事項 {#notes}

- `INTERVAL_TIME` はデータの集計間隔、`WAKEUP_INTERVAL` は Rollup ジョブの実行間隔です。
- `LAST_ELAPSED_MSEC` が `WAKEUP_INTERVAL` を超えていれば、直前の実行時間が設定された実行間隔を超えています。集計対象のデータ量と実行間隔を確認してください。例の `usage_ratio` は実行間隔に対する直前の実行時間の割合（%）です。
- `ENABLED = 0` は Rollup が無効であることを示します。`ALTER ROLLUP rollup_name START` で再び有効にします。`rollup_name` には参照した `ROLLUP_NAME` の値を指定します。
- Rollup の作成と管理は[TAG テーブルと Rollup](/ja/dbms-v2/tables/rollup/overview-use-criteria/#rollup)を参照してください。
