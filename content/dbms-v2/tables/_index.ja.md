---
type: dbms-v2
title: テーブル
weight: 60
toc: true
description: 同じモーターからのデータでも保管期間と更新方法は異なります。まず 1 行で何を表すかを決めます。
---

## 履歴か、現在の状態か {#history-or-current-state}

{{< v2-path "テーブルを選ぶ手順" "1 行の意味" "一意キーと時刻" "更新・削除の範囲" "再起動後の保持" >}}

| 保存するデータ | 適したテーブル | 最初に決める設計事項 |
|---|---|---|
| 毎秒届く温度と振動の測定値 | [TAG](/ja/dbms-v2/tables/tag/) | 名前、基準となる時刻または距離、値と単位 |
| 障害、アラーム、サービスログ | [LOG](/ja/dbms-v2/tables/log/) | 発生時刻と受信時刻を区別する列 |
| 作業指示と使用した部品の在庫 | [TRANSACTION](/ja/dbms-v2/tables/transaction/) | まとめて確定する変更範囲、主キー（PK）と UNIQUE 制約 |
| 機器番号に対応するモデルとメーカー | [LOOKUP](/ja/dbms-v2/tables/lookup/) | マスターデータのキーと変更頻度 |
| 再読み込みで復元できる現在の状態 | [VOLATILE](/ja/dbms-v2/tables/volatile/) | 再起動後の復元元と復元順序 |

計測履歴から毎時同じ統計を繰り返し求める場合は、[TAG ROLLUP](/ja/dbms-v2/tables/rollup/) も検討してください。集計単位と保存期間を先に決め、補正した値が統計にどう反映されるかを確認します。

## すべてを 1 つのテーブルに入れるとどうなるか {#what-happens-if-you-use-one-table-for-everything}

工場には 100 台のモーターがあり、それぞれにモデル名があります。1 台につき毎秒 1 行の温度を記録する場合、モデル名まで毎秒 100 回重複して保存する必要があるでしょうか。
モデルは LOOKUP、測定値は TAG に格納し、モデル別のレポートを作るときにキーで結合できます。測定当時のモデルを固定しておく必要があれば、モデルの変更履歴と適用時刻を別途管理します。

[スキーマ設計](/ja/dbms-v2/schema-design/) · [テーブル別の機能比較](/ja/dbms-v2/reference/support-scope-constraints/table-types-type/) · [活用例](/ja/dbms-v2/cookbook/)

## 既存データを変更する前に {#before-changing-existing-data}

- 過去の 1 行を修正するのか、新しい履歴として追加するのかを決めます。
- 修正対象が TAG の測定値かメタデータかを確認します。
- 再起動が必要なタイミングやロールバックの可否はテーブルごとに異なります。[変更方法の選択](/ja/dbms-v2/schema-design/alter-data-mutation-policy/)を確認してください。
