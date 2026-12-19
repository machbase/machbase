---
type: dbms
title: ROLLUP の実行制御と処理状況
weight: 90
toc: true
description: STOP、START、WAKEUP、FORCE の実行でどこまで処理が進むかを確認し、V$ROLLUP と SHOW ROLLUPGAP を読み取ります。
nextstep: tables/rollup/rollup-rebuild
aliases:
  - /dbms/tag-rollup-usage/ingestion-control-rollup/
  - /dbms/tag-rollup-usage/state-check-rollup/
  - /dbms/tag-rollup-usage/operational-notes-rollup/
  - /dbms-9.0/tag-rollup-usage/ingestion-control-rollup/
  - /dbms-9.0/tag-rollup-usage/state-check-rollup/
  - /dbms-9.0/tag-rollup-usage/operational-notes-rollup/
---

{{< dbms_since >}}

元データには今届いた値があるのにレポートが変わりません。新しい入力がまだ集計されていない場合と、集計済みの過去の値を補正した場合では確認方法が異なります。

| 症状 | 次に確認 |
|---|---|
| 新しい入力が反映されない | [V$ROLLUP](#state-status-rollup-wakeup-interval-vrollup) で `ENABLED` と処理位置を確認 |
| ジョブを早く開始したい | `WAKEUP` で要求。完了まで待つ場合は `FORCE` を確認 |
| 下位集計は正しいが上位が遅れている | 下位から上位へ順に処理し、各段階で GAP を確認 |
| GAP は 0 だが過去の補正が反映されない | 元データが残っているか、[ROLLUP_REBUILD](/ja/dbms/tables/rollup/rollup-rebuild/) に対応しているかを確認 |

<a id="ingestion-start-stop-immediate-collect-rollup"></a>

## ジョブの状態と処理完了 {#job-state-and-processing-completion}

ROLLUP は作成時に自動的に開始します。直後に START を繰り返したり、停止済みのジョブに再度 STOP を実行したりすると、状態エラーが発生する場合があります。
次の実習では、作成 → STOP → 入力 → START → WAKEUP → FORCE の順に状態を区別します。

```sql
CREATE TAG TABLE ch6_control (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_control_ru ON ch6_control(value)
  INTERVAL 1 MIN WAKEUP INTERVAL 10 SEC;
ALTER ROLLUP ch6_control_ru STOP;
INSERT INTO ch6_control VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_control VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_control VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_control VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_control);

SELECT DISTINCT ROLLUP_NAME, ENABLED, INTERVAL_TIME, WAKEUP_INTERVAL
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CONTROL_RU';

ALTER ROLLUP ch6_control_ru START;
ALTER ROLLUP ch6_control_ru WAKEUP;
ALTER ROLLUP ch6_control_ru FORCE;

SELECT rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_control WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

停止状態の ENABLED は 0、INTERVAL_TIME は 60000ms、WAKEUP_INTERVAL は 10000ms です。最後のクエリは、TEMP_01 の 00:00 の平均 15 と 00:01 の平均 30 を返します。

| コマンド | 目的 | 完了の意味 |
|---|---|---|
| STOP | ジョブを停止 | 以後の未処理入力は残る |
| START | 停止したジョブを再開 | 処理位置から続行 |
| WAKEUP | ジョブを起動 | 処理完了は待たない |
| FORCE | 対象ソースの処理範囲に追いつくまで待機 | 過去の修正分の再計算や将来の入力完了ではない |
| ROLLUP_REBUILD | サポート対象の過去バケットを再計算 | 元データの補正後に集計を再構築 |

SQL ALTER の代わりに、名前を指定した`EXEC ROLLUP_START(name)`、`ROLLUP_STOP(name)`、 `ROLLUP_FORCE(name)`も使用できます。
同じ状態遷移を両方の形式で続けて実行しないでください。名前を指定しない一括制御と、特定ジョブの制御の範囲を混同しないでください。

## WAKEUP INTERVAL {#wakeup-interval}

省略時は作成時の INTERVAL と同じです。正数で、集計間隔以下であり、集計間隔を割り切れる値にする必要があります。起動頻度を高めると遅延を減らせますが、処理負荷も増加します。

```sql
ALTER ROLLUP ch6_control_ru SET WAKEUP INTERVAL 5 SEC;
SELECT DISTINCT ROLLUP_NAME, INTERVAL_TIME, WAKEUP_INTERVAL
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CONTROL_RU';
```

`WAKEUP_INTERVAL` が 5000 ms に変わります。次の 7 秒は 60 秒を割り切れないため `ERR-02688` が発生します。
エラーを確認したい場合だけこの文を個別に実行してください。失敗後も実行間隔は先ほど設定した 5 秒のままです。

```sql
ALTER ROLLUP ch6_control_ru SET WAKEUP INTERVAL 7 SEC;
```

<a id="state-status-rollup-wakeup-interval-vrollup"></a>

## V$ROLLUP の読み方 {#read-v-rollup}

| 列 | 意味 |
|---|---|
| ROLLUP_NAME | 制御するジョブ名 |
| ROLLUP_TABLE | 集計の格納先テーブル。カスタムの場合はユーザーが指定した格納先の TAG |
| SOURCE_TABLE, ROOT_TABLE | 直接のソースとジョブの参照元となる元テーブル |
| COLUMN_NAME | 通常集計またはパス集計の対象列 |
| INTERVAL_TIME, WAKEUP_INTERVAL | ミリ秒単位の作成間隔・実行間隔 |
| LAST_WAKEUP_TIME, NEXT_WAKEUP_TIME | 直前の起動時刻と次の予定時刻 |
| EXT_TYPE | 0 は通常、1 は拡張、2 は Custom |
| PREDICATE | 通常の条件式、または Custom の SELECT 本文 |
| ENABLED | ジョブの有効状態 |
| RUN_STATE | `I` は初期、`S` は待機、`R` は処理中 |
| END_RID | ソースの処理位置 |
| LAST_ELAPSED_MSEC | 直前の処理時間（ms） |
| DATABASE_NAME, USER_ID | データベース・所有者の識別 |

```sql
SELECT ROLLUP_NAME, ROLLUP_TABLE, SOURCE_TABLE, ROOT_TABLE,
       INTERVAL_TIME, WAKEUP_INTERVAL, LAST_WAKEUP_TIME, NEXT_WAKEUP_TIME,
       ENABLED, RUN_STATE, LAST_ELAPSED_MSEC
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CONTROL_RU'
 ORDER BY ROLLUP_NAME;
```

`V$ROLLUP` では 1 つのジョブ名に複数の行が表示される場合があります。ソースと処理位置が同じか確認してください。次のコマンドは machsql 専用です。
SDK の通常の SQL API には送らないでください。

```text
SHOW ROLLUPGAP;
```

GAP はソースの RID と ROLLUP の処理済み RID の差です。時間の遅れ自体を表すものではないため、すべての階層と関連ノードの状態を一緒に確認します。
gap=0 でも集計済みの元データの補正が反映されたとは限りません。継続入力中は観測時点によって値が変わるので、再現実習では入力を停止した状態で比較します。

停止中に元データが保持ポリシーで削除された場合、START だけでは復元できません。FORCE は下位から上位の順に実行し、失敗したら最初のエラー、状態、ソースにアクセス可能かを確認してください。

## クリーンアップ {#clean-up}

```sql
DROP ROLLUP ch6_control_ru;
DROP TABLE ch6_control;
```

引数と実行条件は [EXEC リファレンス](/ja/dbms/sql/syntax/execute-procedure-syntax/)と [ROLLUP のトラブルシューティング](/ja/dbms/troubleshooting/rollup/)を参照してください。
