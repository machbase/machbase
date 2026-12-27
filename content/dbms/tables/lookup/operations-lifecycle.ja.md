---
type: dbms
title: LOOKUP のマスター変更と再起動・復旧
weight: 70
toc: true
description: センサーの状態変更前後で行を照合し、永続化、メモリへの反映、バックアップからの復元を確認します。
nextstep: tables/lookup/constraints-errors-troubleshooting
aliases:
  - /dbms/lookup-table-usage/operations-lifecycle/
  - /dbms-9.0/lookup-table-usage/operations-lifecycle/
---

{{< dbms_since >}}

ソウルの 2 台のセンサーのうち `TEMP-01` だけを無効にします。変更後はソウルで `READY` のセンサーが 1 台だけ残るはずです。元の測定値が変わらなくても、マスターテーブルを参照するレポートの結果は変わることがあります。

| タイミング | 確認項目 |
|---|---|
| [変更の前後](#operate-lookup-change) | 同じ条件の行数、対象センサーの変更前後の値 |
| サーバーの再起動 | ディスク上の全行からメモリ上のテーブルとインデックスを再構築するための容量 |
| [バックアップからの復元](#recovery-support-scope-backup-lookup) | 代表的なセンサーの場所と状態、TAG や LOG との結合結果 |

<a id="lifecycle-lookup-data"></a>

## データライフサイクル {#data-lifecycle}

LOOKUP データは、作成、入力、更新、参照、バックアップ、復旧の流れで管理します。

```
テーブル作成
  └── マスター情報を登録
        └── TAG、LOG、TRANSACTION のクエリから JOIN または参照
              └── 運用中に UPDATE・DELETE
                    └── バックアップ・復元・マウント
```

マスターデータは元のイベントより小規模ですが、クエリ結果の解釈に直接影響します。そのため、変更前後の値と適用時点を記録する運用手順を設けます。

<a id="operate-lookup-change"></a>

## マスターデータの変更手順 {#change-reference-data}

運用中に LOOKUP データを変更する場合は、次の順序で進めます。

1. 変更対象行を検索します。
2. 影響範囲を確認します。
3. UPDATE または DELETE を実行します。
4. 必要に応じて`EXEC TABLE_REFRESH(table_name)`を実行します。
5. 代表的なクエリで反映を確認します。

`TABLE_REFRESH` はディスクに保存された LOOKUP の内容をメモリに再反映する場合に使います。通常の SQL で変更するたびに実行する必要はありません。
名前、権限、エラーは [TABLE_REFRESH の構文](/ja/dbms/sql/syntax/execute-procedure-syntax/#table-refresh)を参照してください。

次の実習は 1 台のセンサーの状態を変更します。通常の `UPDATE` の結果を確認するだけなら、途中の `EXEC TABLE_REFRESH` を省略し、直後の `SELECT` を実行してもかまいません。

```sql
CREATE LOOKUP TABLE ch9_ops_sensor (
    sensor_id  VARCHAR(32) PRIMARY KEY,
    site       VARCHAR(16),
    status     VARCHAR(16),
    updated_at DATETIME
);

INSERT INTO ch9_ops_sensor VALUES ('TEMP-01', 'SEOUL', 'READY', NOW);
INSERT INTO ch9_ops_sensor VALUES ('TEMP-02', 'SEOUL', 'READY', NOW);
INSERT INTO ch9_ops_sensor VALUES ('TEMP-03', 'BUSAN', 'READY', NOW);

-- 変更対象を検索します。
SELECT sensor_id, site, status FROM ch9_ops_sensor WHERE sensor_id = 'TEMP-01';

-- 変更します。
UPDATE ch9_ops_sensor
   SET status = 'INACTIVE', updated_at = NOW
 WHERE sensor_id = 'TEMP-01';

-- 保存済みの内容をメモリに再反映する必要がある場合のみ実行
EXEC TABLE_REFRESH(ch9_ops_sensor);

-- 代表的なクエリで確認します。
SELECT sensor_id, status FROM ch9_ops_sensor ORDER BY sensor_id;
```

TEMP-01 だけが `INACTIVE` になり、残りの 2 行は `READY` のままです。

一括変更では、必ず先に対象件数を確認します。

```sql
SELECT COUNT(*) FROM ch9_ops_sensor
 WHERE site = 'SEOUL' AND status = 'READY';
```

TEMP-01 はすでに変更されたため COUNT は 1 です。変更前の対象件数を把握するには先に数えてください。

```sql
DROP TABLE ch9_ops_sensor;
```

<a id="recovery-support-scope-backup-lookup"></a>

<a id="backup-and-recovery-support-ref"></a>

## バックアップ・復旧のサポート範囲 {#backup-and-recovery-support}

LOOKUP はディスクに保存され、データベースのバックアップに含まれます。復元後に全行をメモリに読み込み、インデックスを再構築します。コマンドとエディションごとの対応範囲は[バックアップ、復元、マウント](/ja/dbms/operations/admin/backup-restore-mount/)を参照してください。
復元後は代表的なセンサーのキーと計測履歴を結合し、場所と状態まで確認します。

<a id="lifecycle-lookup-monitoring"></a>

## 運用点検項目 {#operational-checks}

- マスターデータの変更履歴を、別のログや運用手順で残します。
- 大量の UPDATE/DELETE 前に対象件数を確認します。
- 頻繁に JOIN する列にはインデックスを検討します。
- 実際のデータ規模で、サーバー起動時間と LOOKUP の行・インデックスのメモリ使用量を点検します。
- Append の重複キー処理を使用する場合は、`LOOKUP_APPEND_UPDATE_ON_DUPKEY`設定を確認します。
- バックアップからの復旧後は、代表的な JOIN クエリで参照結果を確認します。

## 再読み込みエラー {#reload-failed}

Standard で列追加や再読み込みの失敗後にアクセスできない場合は、エラーに表示された復旧コマンドを確認します。[TABLE_REFRESH による復旧条件](/ja/dbms/sql/syntax/execute-procedure-syntax/#refresh-recovery)
