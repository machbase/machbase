---
type: dbms
title: RETENTION の保持ポリシーと開始時刻
weight: 160
toc: true
description: 保存期間、削除の実行間隔、初回の開始時刻を個別に設定し、ポリシーを解除する順序を確認します。
aliases:
  - /dbms/reference/sql/syntax/retention-syntax/
  - /dbms-9.0/reference/sql/syntax/retention-syntax/
---

{{< dbms_since >}}

RETENTION ポリシーは TAG、KV、LOG テーブルのうち保持期間を過ぎたデータを定期的に削除します。TRANSACTION、LOOKUP、VOLATILE には適用できません。

まず `CREATE RETENTION` で保持期間と実行間隔を定義し、`ALTER TABLE ... ADD RETENTION` で削除対象のテーブルに関連付けます。ポリシーを作成しただけでは削除は始まりません。

| 質問 | 指定箇所 | 例 |
|---|---|---|
| データの保持期間 | ポリシーの `DURATION` | `1 DAY` なら直近 1 日分 |
| 削除頻度 | ポリシーの `INTERVAL` | `1 HOUR` なら 1 時間ごと |
| 初回実行の時刻 | テーブルへの関連付け時の `START AT` | `'02:00'` なら次の午前 2 時（サーバー時刻） |

> ポリシーを関連付けると既存のデータも削除対象になります。先にバックアップと対象期間を確認してください。
> このページのコマンドは構文ごとの例です。最初から手順を試す場合は[一連の実行例](#complete-example)を使ってください。

<a id="create-retention"></a>

## RETENTION ポリシーを作成する {#creating-a-retention-policy}

{{< sql_syntax name="retention" >}}

```text
create_retention_stmt ::=
    'CREATE RETENTION' policy_name
    'DURATION' positive_integer ( 'MONTH' | 'DAY' | 'HOUR' | 'MIN' | 'SEC' )
    'INTERVAL' positive_integer ( 'DAY' | 'HOUR' | 'MIN' | 'SEC' )
```

| 引数 | 説明 |
|----------|------|
| `policy_name` | ポリシー名 |
| `DURATION duration MONTH\|DAY\|HOUR\|MIN\|SEC` | 保持期間。`MONTH` は固定 30 日 |
| `INTERVAL interval DAY\|HOUR\|MIN\|SEC` | 削除の実行間隔 |

```sql
-- 1日間保持し、1時間ごとに削除
CREATE RETENTION policy_1d_1h DURATION 1 DAY INTERVAL 1 HOUR;

-- 30日間保持し、1日ごとに削除
CREATE RETENTION policy_30d_1d DURATION 30 DAY INTERVAL 1 DAY;

-- 3か月間保持し、1日ごとに削除
CREATE RETENTION policy_3m_1d DURATION 3 MONTH INTERVAL 1 DAY;
```

<a id="drop-retention"></a>

## RETENTION ポリシーを削除する {#dropping-a-retention-policy}

```text
drop_retention_stmt ::= 'DROP RETENTION' policy_name
```

このコマンドは、ポリシーを使用しているすべてのテーブルとの[関連付けを解除](#detaching-a-retention-policy-from-a-table)してから実行します。後の例で `policy_1d_1h` を使用するなら、ここでは削除しないでください。

```sql
DROP RETENTION policy_1d_1h;
```

## テーブルに RETENTION ポリシーを適用する {#assigning-a-retention-policy-to-a-table}

```text
alter_table_add_retention_stmt ::=
    'ALTER TABLE' table_name 'ADD RETENTION' policy_name
    [ 'START AT' start_time ]

start_time ::= 'HH:MI'
             | TO_DATE('datetime_string')
             | TO_DATE('datetime_string', 'format_string')
```

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h;
```

<a id="retention-start-at-syntax"></a>

<a id="input-format-for-start-at-ref"></a>

### START AT の入力形式 {#input-format-for-start-at}

{{< dbms_since "v9.0.0" >}}

DBMS 9.0 の START AT はテーブル別の Retention ジョブの初回実行の基準を指定します。CREATE RETENTION には指定しません。省略した場合は従来の実行方法とエラー時の再試行方法が維持されます。

| 形式 | 意味と検証 |
|---|---|
| 'HH:MI' | 正確に 5 文字、00:00～23:59。実行日のサーバーの日付に結合し、現在以下なら翌日 |
| TO_DATE('文字列') | 実行時より未来の日付・時刻。形式省略時はセッション DEFAULT_DATE_FORMAT |
| TO_DATE('文字列','形式') | 2 つの文字列定数で解釈する未来の日付・時刻 |

開始時刻はサーバーのタイムゾーンで解釈し、クライアントやセッションのタイムゾーンではありません。
PREPARE で構文、文字列定数の型、引数数を検査し、EXECUTE で形式、範囲、日付、未来かを検査します。再実行では、その実行時点から判定し直します。以下は独立した適用方法です。適用済みテーブルに再 ADD するとエラーになります。

次の 2 つのコマンドはそれぞれ独立した適用方法です。すでに関連付けがあるテーブルに再び ADD するとエラーになります。

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '02:00';
```

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h
    START AT TO_DATE('2099-01-02 02:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

2099 年は例示です。実際に使う未来の日付に置き換えてください。

### 指定できない入力 {#rejected-input}

以下は、既存の sensor_tag とまだ適用していないポリシーを前提とするエラー確認用の SQL です。正常な実習とは分けて実行してください。

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '24:00';
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '2:00';
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '02:00:00';
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT NULL;
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT NOW;
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT ?;
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h
    START AT TO_DATE('2000-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

形式や範囲の違反、NULL、一般の計算式、サブクエリ、バインドパラメーター、定数以外の TO_DATE 引数には対応していません。日付付きの日時を指定する場合は、現在以前の日時、日付や間隔が表現可能な範囲を超える値もエラーになります。時刻だけを HH:MI で指定し、実行時刻と一致した場合は翌日に繰り越されます。

### 予定と状態 {#schedule-and-state}

`START AT` と `INTERVAL` で決めたスケジュールを維持します。02:00 から 1 時間ごとに実行するジョブが 02:12 に終了しても次回予定は 03:00 です。再起動で複数回の実行を逃しても、1 回処理して元の周期に戻ります。`DURATION` で削除境界を求める際は実際の実行時刻を使用します。

タイムゾーン、夏時間、再起動、変更手順は[運用例](/ja/dbms/operations/admin/policy-data-retention/#retention-start-at)で確認してください。

## テーブルから RETENTION ポリシーを解除する {#detaching-a-retention-policy-from-a-table}

```text
alter_table_drop_retention_stmt ::=
    'ALTER TABLE' table_name 'DROP RETENTION'
```

```sql
ALTER TABLE sensor_tag DROP RETENTION;
```

## RETENTION ポリシーの一覧を取得する {#listing-retention-policies}

`M$RETENTION` にポリシーがあり、`V$RETENTION_JOB` に対象テーブルがない場合は関連付けを確認します。9.0 より前のバージョンでは、2 番目の検索から `START_TIME` と `NEXT_RUN_TIME` を除いてください。

```sql
-- すべてのRETENTIONポリシーを検索
SELECT * FROM M$RETENTION;

-- テーブルごとの適用ジョブと直近の削除境界を確認
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY USER_NAME, TABLE_NAME;
```

## 一通りの例 {#complete-example}

同名のポリシーとテーブルがない新しい実習用 DB で一度だけ実行します。既存オブジェクトがあれば中断し、別の名前を使ってください。

```sql
-- 1. RETENTIONポリシーの作成（1日間保持、1時間ごとに削除）
CREATE RETENTION ret_1d DURATION 1 DAY INTERVAL 1 HOUR;

-- 2. TAGテーブルの作成
CREATE TAG TABLE sensor_tag (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- 3. 夜間に開始するテーブル別ジョブを関連付け
ALTER TABLE sensor_tag ADD RETENTION ret_1d START AT '02:00';

-- 4. 初回の基準時刻と現在未完了の回を確認
SELECT TABLE_NAME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'SENSOR_TAG';

```

`SENSOR_TAG` の 1 行と次の 02:00 を示す開始時刻を確認します。スケジュールを確認してから、以下の後片付けの文を実行します。解除に失敗した場合は後続の実行を止め、ジョブの状態と使用中のポリシーを再確認してください。

```sql
-- 5. ポリシーの関連付けを解除
ALTER TABLE sensor_tag DROP RETENTION;

-- 6. ポリシーの削除
DROP RETENTION ret_1d;

-- 7. 自分で作成した実習用テーブルの削除
DROP TABLE sensor_tag;
```

## 注意点 {#considerations}

- LOG テーブルと TAG テーブルには RETENTION ポリシーを適用できます。
- KV テーブルにも適用できます。
- 1 つのテーブルに適用できる RETENTION ポリシーは 1 つだけです。
- `MONTH` は暦月と異なり、一律 30 日として計算されます。暦の境界が重要な場合はポリシーを `DAY` 単位に換算し、実際の削除境界を検証してください。
- RETENTION ジョブが削除した行は元に戻せないため、保持期間と実行間隔を慎重に設定します。`DROP RETENTION` は、すべてのテーブルからポリシーを解除した後にポリシーの定義だけを削除します。
- `INTERVAL` は削除ジョブの実行間隔です。負荷や再試行によって実際の開始が遅れる場合があります。
- 開始時刻を変更するには、`ALTER TABLE ... DROP RETENTION` で関連付けだけを解除し、新しい `START AT` で再度関連付けます。2 つのコマンドの間はポリシーがテーブルに適用されません。
- NEXT_RUN_TIME は現在の未完了の回、LAST_DELETED_TIME は最後に削除に成功した基準時刻です。START AT を省略すると START_TIME と NEXT_RUN_TIME は NULL になります。
- 存在しないポリシー、未対応のテーブル型、同じテーブルへのポリシーの重複適用はエラーになります。
- 適用中のポリシーを削除する場合は、先にすべてのテーブルからポリシーを解除します。

## 関連項目 {#related-documentation}

- [Retention Policy の役割](/ja/dbms/concepts/features-concepts/#role-retention-policy)

- [V$RETENTION_JOB](/ja/dbms/reference/system-catalog/virtual-table-full/#vretention_job)の状態列の定義
