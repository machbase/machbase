---
type: dbms
title: LOOKUP の列設計とメモリ見積もり
weight: 20
toc: true
description: センサーの設置場所、単位、状態を 1 行にまとめ、全行とセカンダリインデックスに必要なメモリを見積もります。
nextstep: tables/lookup/primary-key-policy
aliases:
  - /dbms/lookup-table-usage/table-structure-schema/
  - /dbms-9.0/lookup-table-usage/table-structure-schema/
---

{{< dbms_since >}}

センサー `TEMP-01` の場所、単位、有効かどうかを 1 行で管理します。主キーにはセンサー ID を使い、現場で変わり得る属性は通常の列に格納します。

| 項目 | 設計時の確認事項 |
|---|---|
| センサー ID | [主キー](/ja/dbms/tables/lookup/primary-key-policy/) 1 列でセンサーを識別できるか確認 |
| 場所、単位、状態 | 絞り込みや結合によく使う値は[通常の列とインデックス](/ja/dbms/tables/lookup/index-performance/)に配置 |
| 機器ごとに異なる設定 | [JSON 列](/ja/dbms/tables/lookup/json-column-query/)に格納し、検索頻度と文書サイズを考慮 |
| 履歴番号 | 小規模な管理履歴には [SEQUENCE](/ja/dbms/tables/lookup/sequence-column/)、増え続ける元データには [LOG](/ja/dbms/tables/log/) を検討 |

<a id="lookup-table-design"></a>

## LOOKUP テーブルの設計 {#lookup-table-design-2}

LOOKUP テーブルは、コードテーブルとマスターデータを保存するタイプです。PRIMARY KEY で各行を識別し、PRIMARY KEY または一般条件式による UPDATE/DELETE をサポートし、ディスクに永続保存されます。

### 永続保存とメモリ検索の構造 {#persistent-storage-and-in-memory-queries}

LOOKUP は永続性とメモリ上での検索を両立する 2 層構造です。

1. 変更された行は、再起動後も保持できるよう永続ストレージに記録されます。
2. サーバー起動時に永続ストレージの LOOKUP 行をすべて読み取り、各列の値を含むメモリ上の行として復元します。
3. メモリ上の各行は必須の `PRIMARY KEY` に対する赤黒木インデックスに登録されます。
4. SQL クエリは、復元されたメモリ行とインデックスを使用します。

概念的には、1 行を次のようなキーと値の組として捉えられます。

```
PRIMARY KEY                       ほかの列の値
sensor_id = 'TEMP-01'  ───────►  { site, unit, status, ... }
          key                              value
```

このため LOOKUP は SQL テーブルのインターフェース、一般条件による検索、JOIN、セカンダリインデックスに対応しながら、特に `PRIMARY KEY` による検索に適しています。
永続ストレージがあっても、照会のたびに必要な行だけをディスクから取得する仕組みではありません。全行と作成した赤黒木のセカンダリインデックスがメモリを使用します。
スキーマ設計時は行数に加えて可変長列、JSON 値、セカンダリインデックスのサイズも考慮します。

メモリ予算には [VOLATILE と共有する上限](/ja/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit)を反映します。
スキーマを決めたら、[設備としきい値の例](/ja/dbms/tables/lookup/patterns-scenarios/)、[複数行の変更](/ja/dbms/tables/lookup/predicate-update-delete/)、[バックアップと復旧](/ja/dbms/tables/lookup/operations-lifecycle/#recovery-support-scope-backup-lookup)の順に確認してください。

## 状態と予定の列 {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

機器コードごとの有効状態は BOOLEAN、毎日の開始時刻は TIME を使います。Cluster では通常列の NOT NULL 宣言に加え入力側でも NULL を検査します。

[型の範囲と制約](/ja/dbms/sql/types/)
