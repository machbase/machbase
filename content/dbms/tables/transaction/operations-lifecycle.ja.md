---
type: dbms
title: TRANSACTION の注文整理とバッチ再開
weight: 70
toc: true
description: 日付と状態が両方一致する行を選び、削除をロールバックして、バックアップと作業の再開位置を確認します。
nextstep: tables/transaction/backup-restore-mount
aliases:
  - /dbms/rdb-table-usage/operations-lifecycle/
  - /dbms-9.0/rdb-table-usage/operations-lifecycle/
---

{{< dbms_since "v8.7.0" >}}

1 月 1 日より前に作成されたキャンセル済み注文だけを削除します。3 行のうちどれを削除すべきか先に決めてから、[ロールバック実習](#operations-rdb-cleanup)で結果を照合してください。

| 注文 ID | 作成日 | 状態 | 処理 |
|---|---|---|---|
| 1 | 2025 年 12 月 1 日 | 取り消し | 削除候補 |
| 2 | 2025 年 12 月 1 日 | 処理待ち | まだ処理が残っているため保持 |
| 3 | 2026 年 2 月 1 日 | 取り消し | 日付条件の範囲外なので保持 |

削除直後には 2 行、ロールバック後には元の 3 行が表示されるはずです。運用作業では先に[バックアップの確認](#operations-rdb-backup-recovery)と再開基準の準備を行ってください。

<a id="operations-rdb-lifecycle"></a>

<a id="data-retention-criteria-ref"></a>

## データの保持基準 {#data-retention-criteria}

TAG・LOG には元の時系列データ、TRANSACTION には変更可能な状態や要約結果を格納できます。両方の保持期間が同じである必要はありません。TRANSACTION には TAG・LOG の Retention Policy をそのまま適用しません。
業務条件に適した DELETE と外部ジョブスケジュールを設計してください。

<a id="operations-rdb-transaction"></a>
<a id="operations-rdb-cleanup"></a>

<a id="deletion-and-rollback-ref"></a>

## 削除とロールバック {#deletion-and-rollback}

```sql
CREATE TRANSACTION TABLE ch8_cleanup (
    id      LONG PRIMARY KEY,
    status  VARCHAR(16),
    created DATETIME
);
INSERT INTO ch8_cleanup VALUES (1, 'CANCELLED', TO_DATE('2025-12-01', 'YYYY-MM-DD'));
INSERT INTO ch8_cleanup VALUES (2, 'PENDING', TO_DATE('2025-12-01', 'YYYY-MM-DD'));
INSERT INTO ch8_cleanup VALUES (3, 'CANCELLED', TO_DATE('2026-02-01', 'YYYY-MM-DD'));

BEGIN;
SELECT COUNT(*) AS delete_candidates FROM ch8_cleanup
 WHERE status = 'CANCELLED' AND created < TO_DATE('2026-01-01', 'YYYY-MM-DD');
DELETE FROM ch8_cleanup
 WHERE status = 'CANCELLED' AND created < TO_DATE('2026-01-01', 'YYYY-MM-DD');
SELECT id, status FROM ch8_cleanup ORDER BY id;
ROLLBACK;

SELECT COUNT(*) AS after_rollback FROM ch8_cleanup;
```

対象は 1 件で、削除中は 2 番と 3 番が残り、ロールバック後は 3 件になります。この実習は確認のためロールバックしました。運用環境で確定するときは業務上の承認と結果の確認を済ませてから COMMIT を使います。
トランザクション終了前に結果カーソルを閉じてください。

事前の検索件数と実際の影響行数を同じものと見なさないよう注意してください。同時変更とスナップショット競合を考慮し、実行時に得た影響行数と最終状態まで記録してください。 [ロックと再試行](/ja/dbms/tables/transaction/locking-conflict-timeout/)で関連する状況を確認できます。

<a id="process-batches-and-resume-after-interruptions-ref"></a>

## バッチ処理と再開 {#process-batches-and-resume-after-interruptions}

全件を 1 つの長いトランザクションで削除せず、日付区間や一意キーの範囲に分けます。各区間の境界、処理件数、コミット結果を記録し、途中で障害が発生してもどこから再開すべきか分かるようにしてください。

マスターデータを移動する際は、ほかのテーブルへのコピー結果を確認してから元データを削除します。複数の TRANSACTION テーブルを更新するコミットの途中で障害が発生した場合は、障害時の原子的なコミットを前提にせず、すべてのテーブルで結果を確認してから再開します。
[トランザクションの保証範囲](/ja/dbms/tables/transaction/transaction/)に合わせて、コピー結果の確認と再開手順を設計してください。
BEGIN 内で外部 API の呼び出しや長いファイル処理を待たないことも重要です。

<a id="operations-rdb-backup-recovery"></a>

<a id="backup-validation-ref"></a>

## バックアップの検証 {#backup-validation}

バックアップコマンドの成功に加えて、マウントしたバックアップで業務キー、行数、合計、インデックスを確認してください。マウント先の照会には `マウント別名.所有者.テーブル名` の 3 部構成の名前を使います。
2 部構成の名前で稼働中のデータと混同しないようにしてください。

TRANSACTION は、増分バックアップでもその時点のテーブルストレージ全体のスナップショットを含みます。変更行数に比例してだけ容量が増えると計算しないでください。
具体的な実習は[バックアップ・リストア・マウント](/ja/dbms/tables/transaction/backup-restore-mount/)にあります。

<a id="operations-rdb-checklist"></a>

<a id="checks-after-cleanup-ref"></a>

## 削除後の運用点検 {#checks-after-cleanup}

容量を確保するには、サポートされるデータ整理とバックアップの手順を使用します。

```sql
DROP TABLE ch8_cleanup;
```

削除処理が失敗したら、追加削除を試す前に、最後に成功した区間とコミット結果を確認してください。これらの記録が、データの欠落と重複処理を減らすために必要です。
