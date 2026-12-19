---
type: dbms
title: データ補正・削除とロールバックの方針
weight: 30
toc: true
description: テーブル型ごとに UPDATE、DELETE、TRUNCATE の条件を比較し、確定のタイミングと失敗時に取り消せる範囲を決めます。
nextstep: schema-design/table-types-patterns-type-anti
aliases:
  - /dbms/data-modeling-table-design/alter-data-mutation-policy/
  - /dbms-9.0/data-modeling-table-design/alter-data-mutation-policy/
---

{{< dbms_since >}}

センサーの不正な値を修正するときは、**特定の観測値の補正**、**設備属性の変更**、**保存期間を過ぎた履歴の削除**を区別します。同じ機器に対する処理でも、変更対象と取り消せる範囲が異なります。

> **一括削除前の確認** · 9.0 Standard Edition で TRANSACTION テーブルの `TRUNCATE` は
> 先行する DML をコミットし、全行削除を確定します。ロールバックが必要なら同じ接続の明示的なトランザクションで
> `DELETE` を使い、[コミットを伴う DDL](/ja/dbms/tables/transaction/transaction/#ddl90) を実行する前に結果を確認してください。

{{< dbms-path "変更手順" "対象行を確認" "復旧用データを確認" "変更範囲を決定" "更新・削除" "行数と集計を照合" >}}

## テーブルの種類ごとに可能なデータ変更 {#supported-changes-by-table-type}

| テーブルタイプ | UPDATE | DELETE | TRUNCATE |
|------------|--------|--------|----------|
| TAG | Standard Edition の DATA 補正にはタグ選択と BASETIME の両方の条件が必要 | `BEFORE`、タグ/軸条件、または全削除 | X |
| LOG | X | `BEFORE`、`OLDEST`、`EXCEPT`、全削除 | O |
| TRANSACTION | O | O | O |
| VOLATILE | 主キー条件 | 主キーの一致または全行削除 | X |
| LOOKUP | WHERE 必須、主キーは変更不可 | 一般条件式または全削除 | X |

LOG は入力したイベントを更新しない構造です。頻繁に変更する状態や設定は VOLATILE、LOOKUP、TRANSACTION に保存してください。

## 変更単位と失敗処理 {#change-scope-and-failure-handling}

| 操作 | モデルで決める事項 |
|---|---|
| 現在の設定値の更新 | キー、許容値、同時更新者の処理 |
| 誤った計測値の補正 | タグ・時間範囲、補正理由、ROLLUP 再計算 |
| LOG イベントの訂正 | 原文を残して補正イベントを関連付けるか |
| 参照キーの置き換え | 参照データの切り替え順序と途中失敗の処理 |
| 期間の指定による削除 | 保持基準時刻、削除範囲、必要なバックアップ |

複数の TRANSACTION DML は明示的トランザクションにまとめられます。LOOKUP・VOLATILE の変更や LOG・TAG 入力も同じトランザクションに参加すると考えないでください。
TAG 履歴の保存後に VOLATILE キャッシュ更新が失敗しても履歴は残る場合があり、再構築や再試行が必要です。Append の参加範囲は API と対象タイプで異なるため、[SDK サポート範囲](/ja/dbms/connect/sdk-support-scope/)で確認します。

複数行を変更する前に、同じ条件で件数と代表行を確認します。この事前検索は行をロックせず、後の変更範囲を固定するものでもありません。同時入力・更新がある場合は作業時間と対象範囲も制御し、結果の影響行数と変更後の値を確認します。

<a id="policy-update"></a>

## UPDATE ポリシー {#update-policy}

### TRANSACTION, VOLATILE, LOOKUP {#transaction-volatile-lookup}

- TRANSACTION テーブルは通常のリレーショナルな `UPDATE` とトランザクションに対応します。
- VOLATILE は主キーの等価条件で対象を指定します。[値の変更例](/ja/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update)で新しい値を直接指定する場合と、既存値に加算する場合を区別してください。
- LOOKUP は一般条件式を使えますが、主キー列そのものは変更できません。

LOOKUP UPDATE には WHERE が必要です。LOOKUP・VOLATILE の主キー変更は削除と新キー入力を別々の文で行うため、元データの保護と参照の切り替え順序を先に定めます。
両方をまとめてロールバックする必要がある場合は TRANSACTION を検討します。

LOOKUP が対応する条件と式は [LOOKUP の条件付き UPDATE](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/) を参照してください。

<a id="policy-update-policy-tag-data-update"></a>
<a id="policy-update-distinction-tag-data-update-metadata"></a>
<a id="policy-update-tag-data-update-where-set-standard-only"></a>

### TAG data UPDATE {#tag-data-update}

TAG の実際の時系列データとメタデータは、異なる構文で更新します。

| 対象 | 構文 | 主な制約 |
|------|------|-----------|
| 時系列データ | `UPDATE tag_table SET ... WHERE ...` | タグ選択と BASETIME の両条件が必要 |
| メタデータ | `UPDATE tag_table METADATA SET ...` | TAG メタデータ専用構文 |

TAG データの UPDATE は Standard Edition の論理 TAG テーブルで使えます。タグ名、BASETIME、メタデータ列は `SET` の対象にできません。
対象区間をすでに集計している場合は、元データが残っているかと [ROLLUP_REBUILD が対応する階層](/ja/dbms/tables/rollup/rollup-rebuild/)を確認してから再計算してください。

TAG DATA の SET の右辺では既存行の列を参照できないため、`SET value = value + 1` のように一括加算して補正することはできません。
計算した補正値を定数またはパラメーターで渡し、必要な範囲に絞ります。複数回の補正履歴が必要なら、現在値を上書きするだけでなく、変更前後の値と理由を別の履歴に保存します。

タグ名と時刻の条件、値の式は次の構文で確認してください。

- [TAG data UPDATE](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)
- [TAG data UPDATE の WHERE/SET 制約](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/)
- [TAG メタデータ](/ja/dbms/tables/tag/tag-metadata/)

LOG は `UPDATE` をサポートしません。

<a id="policy-delete"></a>

## DELETE ポリシー {#delete-policy}

### TRANSACTION, VOLATILE, LOOKUP {#transaction-volatile-lookup-1}

- TRANSACTION は一般的な `WHERE` 条件で削除できます。
- VOLATILE は主キー条件で削除するか、条件なしで全行を削除できます。
- LOOKUP は一般条件式で削除するか、`WHERE` なしで全行を削除できます。

LOOKUP が対応する条件は [LOOKUP の条件付き DELETE](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/) を参照してください。

### LOG {#log}

LOG は任意の一般的な `WHERE` ではなく、ログ保持用の削除構文を使います。`OLDEST`、`EXCEPT`、 `BEFORE`、全削除から目的に合う形式を選びます。
正確な構文と実行例は [LOG データライフサイクル](/ja/dbms/tables/log/operations-lifecycle/)を参照してください。

<a id="condition-tag-kv-delete-before"></a>

### TAG/KV {#tagkv}

TAG/KV は `BEFORE` で古いデータを削除するか、タグ名と軸の条件で対象を指定します。`BEFORE` の時刻は現在より前である必要があります。
実行構文は [TAG データの整理](/ja/dbms/tables/tag/operations-lifecycle/)を参照してください。

保持目的の手動削除を繰り返す場合は [Retention Policy](/ja/dbms/operations/admin/policy-data-retention/)を使用します。

<a id="delete-tag-metadata"></a>
<a id="policy-delete-delete-tag-metadata"></a>

### TAG メタデータ {#tag-metadata}

TAG のメタデータは `DELETE FROM table_name METADATA` の形式で削除します。対象に実データのあるタグが 1 つでも含まれていれば、文全体が失敗します。

詳細は [TAG メタデータ](/ja/dbms/tables/tag/tag-metadata/)を参照してください。

<a id="policy-truncate"></a>

## TRUNCATE ポリシー {#truncate-policy}

{{< dbms_version_status "changed" "v9.0.0" >}}

TRANSACTION テーブルで **2 行を削除して取り消す**場合を考えます。8.7 でトランザクション内の `TRUNCATE` 直後は 0 行、`ROLLBACK` 後は 2 行です。
9.0 で同じ操作を行うと両方とも 0 行です。[DELETE と TRUNCATE の比較実習](/ja/dbms/tables/transaction/transaction/#ddl-lab)と[バージョン移行ガイド](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)で確認してください。

`TRUNCATE TABLE` は LOG と TRANSACTION だけでサポートされます。スキーマとインデックス定義を保持し、すべての行を削除します。

| 項目 | TRUNCATE | DELETE |
|------|----------|--------|
| 対象 | テーブル全体 | タイプにより全体または条件指定 |
| `WHERE` | 不可 | 対応範囲で可能 |
| TRANSACTION のロールバック · 8.7 | 可 | 可 |
| TRANSACTION のロールバック · 9.0 | 不可。削除が確定 | コミットするまで可能 |

削除前にバックアップと再入力経路を確認します。TAG は対応する `BEFORE` またはタグ/軸条件、VOLATILE・LOOKUP の全削除は条件なしの `DELETE` を使用します。

LOG で削除した元データは TRANSACTION の `ROLLBACK` で復元できません。確定済みの変更も後の ROLLBACK では取り消せません。
また、削除と物理ディスク容量の解放が同時とは限らないので、ストレージ使用量と対象テーブルの整理状況を確認します。
