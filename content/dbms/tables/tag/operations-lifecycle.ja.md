---
type: dbms
title: TAG の削除・保管・重複排除
weight: 70
toc: true
description: 観測行とタグ登録情報を区別して削除し、再送した測定値が残る条件を確認します。
nextstep: tables/tag/tag-data-update-correction
aliases:
  - /neo/sql/remove-duplicate/
  - /dbms/tag-table-usage/operations-lifecycle/
  - /dbms-9.0/tag-table-usage/operations-lifecycle/
---

{{< dbms_since >}}

古い値の削除、同じパケットの再送、不正な値の補正にはそれぞれ異なる処理が必要です。まずどのような結果を残したいかを決めてください。

| 残したい結果 | 操作 |
|---|---|
| 昨日までの観測だけを削除してセンサー登録を維持 | 下の DATA 削除範囲を確認し、定期処理は[保存ポリシー](/ja/dbms/operations/admin/policy-data-retention/)で設定 |
| 再送された観測について最初の値だけを保持 | Standard Edition の[自動重複排除](#original-85-duplication-removal)で検査期間を指定 |
| 後から届いた補正値を採用 | [データ補正](/ja/dbms/tables/tag/tag-data-update-correction/)で対象と適用値を指定 |
| 元データの削除後も過去の月別統計を維持 | 元データと [ROLLUP](/ja/dbms/tables/rollup/) の保存範囲を別々に決め、再構築範囲を確認 |

<a id="original-85-deleting-data"></a>

## TAG データの削除 {#delete-tag-data}

TAG データはタグ識別子と軸条件を使用して削除範囲を制限します。時間軸 TAG の代表的な選択肢は次のとおりです。

| 目的 | 条件 |
| --- | --- |
| 1 タグの全データを削除 | タグの `PRIMARY KEY` が一致 |
| 1 タグの時間範囲を削除 | タグの一致と BASETIME の範囲 |
| 全タグの過去データを削除 | BASETIME 条件または`BEFORE` |
| テーブルの全データを削除 | 条件なしの TAG `DELETE` |

次の例では専用の検証テーブルを作成し、削除範囲を確認して後片付けします。

```sql
CREATE TAG TABLE ch5_lifecycle (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
);

INSERT INTO ch5_lifecycle VALUES
    ('TAG_0001', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1.0);
INSERT INTO ch5_lifecycle VALUES
    ('TAG_0001', TO_DATE('2026-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 2.0);
INSERT INTO ch5_lifecycle VALUES
    ('TAG_0002', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 3.0);

DELETE FROM ch5_lifecycle
 WHERE name = 'TAG_0001'
   AND time < TO_DATE('2026-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS');

SELECT name, time, value
  FROM ch5_lifecycle
 ORDER BY name, time;

DELETE FROM ch5_lifecycle;
SELECT COUNT(*) FROM ch5_lifecycle;
DROP TABLE ch5_lifecycle;
```

最初の `DELETE` は名前と時刻の**両方**の条件に一致する 1 行だけを削除します。

| タグ | 日付 | 値 | 最初の削除結果 |
|---|---|---|---|
| `TAG_0001` | 1 月 1 日 | 1.0 | 両方の条件に一致するため削除 |
| `TAG_0001` | 1 月 2 日 | 2.0 | `<` 条件の境界と等しいため保持 |
| `TAG_0002` | 1 月 1 日 | 3.0 | 対象の名前と異なるため保持 |

2 番目の `DELETE` には条件がないため、残りの 2 行もすべて削除されて `COUNT(*)` が 0 になります。この操作では METADATA は削除されません。
タグの登録情報も削除する場合は [METADATA 削除](/ja/dbms/tables/tag/tag-metadata/)の条件を確認します。

削除条件の演算子と Edition ごとのサポート範囲は [TAG DELETE 構文](/ja/dbms/sql/syntax/dml-syntax/)を参照してください。
手動削除を定期的に繰り返す必要がある場合は、 [Retention Policy](/ja/dbms/operations/admin/policy-data-retention/)を使用してください。

### ROLLUP データの処理 {#handle-rollup-data}

元データを削除しても計算済みの ROLLUP は変わりません。過去の集計を維持したい場合は元データがなくなった区間を再計算しないでください。誤って入力した行を削除してレポートも直す場合は、残っている元データの範囲と[再構築できる階層](/ja/dbms/tables/rollup/rollup-rebuild/)を確認してください。
定期的な整理には ROLLUP の削除コマンドを繰り返さず、対応する保存ポリシーを使います。

- [ROLLUP の部分削除と再構築](/ja/dbms/tables/rollup/rollup-rebuild/)
- [TAG データ訂正後の ROLLUP 再構築](/ja/dbms/tables/tag/tag-data-update-correction/)

### 削除中断後の確認 {#delete-recovery}

失敗やキャンセルで削除済みの行が元に戻るとは限りません。9.0 では失敗・キャンセルした削除範囲を再起動時に再適用しません。
異常終了時は復旧後に同じタグの対象区間、境界直後、削除開始後の新規行を別々に確認します。[削除条件](/ja/dbms/sql/syntax/dml-syntax/)に従い、残った範囲だけを処理します。

<a id="original-85-duplication-removal"></a>

## 自動重複排除 {#automatic-deduplication}

`TAG_DUPLICATE_CHECK_DURATION`は重複検査期間を分単位で設定します。Standard Edition では 0～43200 分を指定でき、0 は無効化を表します。
Cluster Edition では 0 のみ許可されるため、以下の有効化の実習は Standard Edition 専用です。

サーバー時刻を基準とする検査期間内のデータで、タグと軸の値が同じ行を重複と判定します。データ値が異なっても重複とみなされ、先に入力された行が残ります。インデックス処理と重複行の整理中に実行されるため、Append の成功応答を「重複排除済みの行数」と解釈しないでください。
遅延到着データが検査期間外の場合は期待した重複排除が行われない場合があり、業務キーの一意制約の代わりにはなりません。

```sql
CREATE TAG TABLE ch5_dedup (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
) TAG_DUPLICATE_CHECK_DURATION = 1440;

INSERT INTO ch5_dedup VALUES ('TAG_0001', NOW, 1.0);
INSERT INTO ch5_dedup SELECT name, time, value FROM ch5_dedup;

EXEC TABLE_FLUSH(ch5_dedup);
EXEC INDEX_FLUSH(ch5_dedup);

SELECT name, time, value
  FROM ch5_dedup
 WHERE name = 'TAG_0001';

ALTER TABLE ch5_dedup SET TAG_DUPLICATE_CHECK_DURATION = 60;
DROP TABLE ch5_dedup;
```

2 回目の入力は先頭行をコピーするので、軸の時刻まで完全に同じです。この実習では同時入力がないことを前提とします。格納バッファとインデックスの処理を待ち、1 行が残ることを確認します。
通常の収集ループでは各行で 2 つのフラッシュ操作を呼び出さないでください。

全属性と制約は現在のバージョンの [CREATE TAG TABLE 構文](/ja/dbms/sql/syntax/ddl-syntax/)で確認してください。
保持ポリシーですでに削除されたデータは、重複判定の対象として残っていません。

## 運用の確認手順 {#operational-checklist}

1. 生データと ROLLUP の保持期間をそれぞれ決めます。
2. 遅延到着データの最大遅延を測定し、重複検査期間を決めます。
3. 削除や補正の前に `SELECT` で対象のタグと時間範囲を確認します。
4. 大量変更後に ROLLUP と代表的な検索結果を検証します。
5. 入力量、ディスク使用量、Retention の実行状態をまとめて監視します。
