---
type: dbms
title: LOG の削除境界と保存ポリシー
weight: 70
toc: true
description: OLDEST、EXCEPT、BEFORE で消える行と残る行を比較し、定期的に実行する保存ポリシーを適用します。
nextstep: tables/log/constraints-errors-troubleshooting
aliases:
  - /dbms/log-table-usage/operations-lifecycle/
  - /dbms-9.0/log-table-usage/operations-lifecycle/
---

{{< dbms_since >}}

1 月 2 日午前 0 時までに収集したログを削除するとします。LOG の `BEFORE` は**指定時刻と完全に一致する行も削除**します。先に到着時刻 `_arrival_time` が境界時刻以下の行を数えてください。

{{< callout type="warning" >}}
`event_time` が昨日でも、今日届いたログは収集時刻を基準にすると今日の記録に含まれます。[2 つの時刻の違い](/ja/dbms/tables/log/arrival-time-model/)と[バックアップから読み直せるか](#lifecycle-log-backup)を確認してから実行してください。
{{< /callout >}}

[同じ 3 行で削除方法を比較する](#delete-log-examples) · [定期削除](#retention-log-policy) · [削除後のディスク使用量](#lifecycle-log-monitoring)

<a id="original-85-deleting-data"></a>
<a id="delete-log-syntax"></a>

<a id="choose-a-deletion-method-ref"></a>

## 削除方法の選択 {#choose-a-deletion-method}

| 目的 | コマンド | 基準 |
|---|---|---|
| 古い N 行を削除 | OLDEST n ROWS | 古い入力行から削除 |
| 最新の N 行のみ保持 | EXCEPT n ROWS | 残す行数 |
| 直近の期間のみ保持 | EXCEPT n DAY など | サーバーの現在時刻から期間を引いた境界 |
| 固定時刻まで削除 | BEFORE datetime_expr | 指定した _arrival_time の境界を含む |
| 全データを削除 | 条件なしの DELETE または TRUNCATE | 全行 |
| 定期的な期間管理 | Retention Policy | 保存期間と実行間隔 |

LOG から削除した行は TRANSACTION の `ROLLBACK` で復元できません。運用環境ではバックアップと実際の対象範囲を確認してから実行してください。

<a id="delete-log-examples"></a>

<a id="compare-deletion-methods-ref"></a>

## 削除方式の比較 {#compare-deletion-methods}

削除コマンドを続けて実行すると、前の削除が次の結果に影響します。ここでは同じ 3 行を別々のテーブルにコピーして比較します。

```sql
CREATE LOG TABLE ch7_lifecycle (event_id INTEGER);
CREATE LOG TABLE ch7_oldest (event_id INTEGER);
CREATE LOG TABLE ch7_keep (event_id INTEGER);
CREATE LOG TABLE ch7_before (event_id INTEGER);

INSERT INTO ch7_lifecycle(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-01', 'YYYY-MM-DD'), 1);
INSERT INTO ch7_lifecycle(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-02', 'YYYY-MM-DD'), 2);
INSERT INTO ch7_lifecycle(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-03', 'YYYY-MM-DD'), 3);

INSERT INTO ch7_oldest(_arrival_time, event_id)
SELECT _arrival_time, event_id FROM ch7_lifecycle ORDER BY _arrival_time;
INSERT INTO ch7_keep(_arrival_time, event_id)
SELECT _arrival_time, event_id FROM ch7_lifecycle ORDER BY _arrival_time;
INSERT INTO ch7_before(_arrival_time, event_id)
SELECT _arrival_time, event_id FROM ch7_lifecycle ORDER BY _arrival_time;

SELECT COUNT(*) AS delete_candidates FROM ch7_before
 WHERE _arrival_time <= TO_DATE('2026-01-02', 'YYYY-MM-DD');

DELETE FROM ch7_oldest OLDEST 1 ROWS;
DELETE FROM ch7_keep EXCEPT 1 ROWS;
DELETE FROM ch7_before BEFORE TO_DATE('2026-01-02', 'YYYY-MM-DD');

SELECT event_id FROM ch7_oldest ORDER BY event_id;
SELECT event_id FROM ch7_keep ORDER BY event_id;
SELECT event_id FROM ch7_before ORDER BY event_id;
```

削除前に確認した件数は 2 です。各テーブルに残るイベントは次のとおりです。

| テーブル | 残る event_id |
|---|---|
| ch7_oldest | 2, 3 |
| ch7_keep | 3 |
| ch7_before | 3 |

BEFORE という名前は誤解しやすい点です。LOG の削除には指定した時刻と等しい行も含まれます。`WHERE _arrival_time < 境界` で事前に数えると削除対象とずれることがあるので、上のように `<=` で確認してください。

```sql
DELETE FROM ch7_lifecycle;
SELECT COUNT(*) AS remaining_rows FROM ch7_lifecycle;

DROP TABLE ch7_before;
DROP TABLE ch7_keep;
DROP TABLE ch7_oldest;
DROP TABLE ch7_lifecycle;
```

全件 DELETE 後の件数は 0 になり、テーブル定義は残ります。

<a id="deletion-by-relative-period-ref"></a>

## 相対期間による削除 {#deletion-by-relative-period}

```sql
CREATE LOG TABLE ch7_period (event_id INTEGER);
INSERT INTO ch7_period(_arrival_time, event_id) VALUES (SYSDATE - 2d, 1);
INSERT INTO ch7_period(_arrival_time, event_id) VALUES (SYSDATE, 2);

DELETE FROM ch7_period EXCEPT 1 DAY;
SELECT event_id FROM ch7_period ORDER BY event_id;

DROP TABLE ch7_period;
```

作成から検索まで続けて実行すると、イベント 2 だけが残ります。基準は「最後に入力された行の時刻」ではなく、サーバーの現在時刻です。入力が停止していても時間は進むことを、保持ポリシーにも反映してください。

<a id="retention-log-policy"></a>

<a id="retention-policy-ref"></a>

## Retention Policy {#retention-policy}

次は保存期間 1 日、実行間隔 1 分で検証する例です。この値は実習専用です。ポリシーの作成とテーブルへの関連付けに必要な権限を持つアカウントを使ってください。

```sql
CREATE LOG TABLE ch7_retention (event_id INTEGER);
INSERT INTO ch7_retention(_arrival_time, event_id) VALUES (SYSDATE - 2d, 1);
INSERT INTO ch7_retention(_arrival_time, event_id) VALUES (SYSDATE, 2);

CREATE RETENTION ch7_policy DURATION 1 DAY INTERVAL 1 MIN;
ALTER TABLE ch7_retention ADD RETENTION ch7_policy;

SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'CH7_POLICY';
SELECT TABLE_NAME, POLICY_NAME, STATE, LAST_DELETED_TIME
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'CH7_RETENTION';
SELECT event_id FROM ch7_retention ORDER BY event_id;
```

`DURATION` は残す期間、`INTERVAL` は削除を実行する間隔です。ポリシーを関連付けた直後に次の 2 つのクエリまで続けて実行すると、まだ 2 行とも見える場合があります。**1 周期の 1 分と処理時間が過ぎてから**以下のクエリだけを再実行してください。

| 確認のタイミング | 確認する内容 |
|---|---|
| 関連付けの直後 | `M$RETENTION` で保存期間 86,400 秒、間隔 60 秒。`V$RETENTION_JOB` が `WAITING`、`LAST_DELETED_TIME` が NULL なら 1 番と 2 番の両方がまだ見える場合がある |
| 最初の削除が終わった後 | 2 日前の 1 番が消え、2 番だけが残ることを確認 |
| ポリシーの関連付けを解除した後 | ジョブのクエリ結果が 0 行であることを確認 |

`WAITING` だけで完了したと判断しないでください。`LAST_DELETED_TIME` は削除の基準時刻です。実際に削除された範囲は、テーブルに残っている行と合わせて確認します。

```sql
SELECT TABLE_NAME, STATE, LAST_DELETED_TIME
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'CH7_RETENTION';
SELECT event_id FROM ch7_retention ORDER BY event_id;
```

実習が終わったら、適用を解除してからポリシーとテーブルを削除します。

```sql
ALTER TABLE ch7_retention DROP RETENTION;
SELECT TABLE_NAME FROM V$RETENTION_JOB WHERE TABLE_NAME = 'CH7_RETENTION';
DROP RETENTION ch7_policy;
DROP TABLE ch7_retention;
```

関連付けを解除するとジョブのクエリ結果は 0 行です。すでに削除した行は復元されません。1 テーブルに関連付けられるポリシーは 1 つです。使用中のポリシーは関連付けを解除してから削除します。
運用の詳細は[データ保存ポリシー](/ja/dbms/operations/admin/policy-data-retention/)を参照してください。

<a id="lifecycle-log-backup"></a>

<a id="verify-backups-before-deletion-ref"></a>

## 削除前のバックアップ検証 {#verify-backups-before-deletion}

バックアップファイルが存在するだけでは復旧できるか判断できません。削除対象の期間をマウントしたバックアップか隔離した復元環境で実際に照会してください。元データ、バックアップ、別に作成した集計結果の保存期間も個別に決めます。
環境別のコマンドは[バックアップ、復元、マウント](/ja/dbms/operations/admin/backup-restore-mount/)を参照してください。

<a id="lifecycle-log-monitoring"></a>

<a id="data-and-disk-space-ref"></a>

## データとディスク領域 {#data-and-disk-space}

行が検索結果から消える時点と、OS 上のファイル領域が回収される時点は異なる場合があります。入力量、残っている行の最古の時刻、インデックスとストレージのクリーンアップ状態、ディスク使用量を併せて確認してください。
削除直後にディスク使用量が減らないことを理由に、さらに広い期間を削除しないでください。

削除結果が予想と異なる場合は、境界時刻と適用されたポリシーを確認してください。保存義務があるデータでは追加の削除を止め、担当者と対象範囲を先に確認することを推奨します。

### 初回の削除を夜間に設定する {#schedule-the-first-deletion-for-nighttime}

{{< dbms_since "v9.0.0" >}}

上の実習は START AT を省略する従来方式です。夜間などの指定時刻から初回削除を開始するには、関連付け時に START AT を指定します。適用済みジョブの時刻変更は、先に解除する必要があります。 [時刻指定、再起動、状態確認](/ja/dbms/operations/admin/policy-data-retention/#retention-start-at)を参照してください。
LOG の _ARRIVAL_TIME による削除基準と DURATION は変わりません。
