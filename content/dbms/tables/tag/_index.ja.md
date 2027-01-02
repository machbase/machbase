---
type: dbms
title: TAG テーブル
weight: 10
toc: true
description: 名前と時刻または距離で測定履歴を記録し、現在の属性、重複、集計、値の補正を管理します。
nextstep: tables/tag/overview-use-criteria
aliases:
  - /neo/sql/tag-table/
  - /dbms/tag-table-usage/
  - /dbms-9.0/tag-table-usage/
---

{{< dbms_since >}}

**TAG テーブル**は、センサーや機器などの名前ごとに、時間または距離に沿って測定履歴を保存します。名前で測定対象を、基準軸で測定時刻や地点を特定します。

温度計 `TEMP_001` から 10 時と 10 時 1 分に測定値が届きました。名前は 1 つでも計測履歴は **2 行**です。センサーの場所のようにタグごとに 1 つあればよい現在の属性は `METADATA` に、各時点の値や品質コードは `DATA` に保存します。

{{< dbms-path "初めての TAG テーブル" "[軸を選択](/ja/dbms/tables/tag/overview-use-criteria/)" "[テーブル作成](/ja/dbms/tables/tag/create-alter-drop/)" "[2 行を入力](/ja/dbms/tables/tag/data-input-mutation/)" "[区間を検索](/ja/dbms/tables/tag/query-analysis/)" >}}

{{< dbms-cards >}}
tables/tag/table-structure-schema|測定単位と列の設計|時間軸と距離軸、許容範囲、波形、バイナリデータ
tables/tag/tag-metadata|センサー属性の管理|タグごとに設置場所と状態、JSON、ARRAY を管理
tables/tag/tag-data-update-correction|誤った測定値の補正|元データの保持、NULL の扱い、ROLLUP の再構築
tables/tag/patterns-scenarios|センサー・計器・車両のモデル|工場データと、建物内の複数の設備で共有する計器を分析
{{< /dbms-cards >}}

<a id="after-collection-begins-ref"></a>

## 収集開始後に確認すること {#after-collection-begins}

| 状況 | 確認する内容 |
|---|---|
| 測定前にセンサー一覧を登録 | [tagmetaimport](/ja/dbms/tables/tag/tagmetaimport/) で CSV を読み込み、測定行と別に登録件数を確認 |
| 過去のパケットが再度届く | [重複排除と保存ポリシー](/ja/dbms/tables/tag/operations-lifecycle/)で検査期間と削除範囲を決定 |
| センサーごとの遅延到着データを確認 | [TAG の照会と統計](/ja/dbms/tables/tag/query-analysis/#tag-stat-axis-schema)で軸範囲と直近行を区別 |
| 異常信号を条件に繰り返し検索 | [インデックスの選択](/ja/dbms/tables/tag/index-performance/)で名前と軸範囲を値の条件と区別 |
| 補正の失敗や統計列のエラー | [症状別のトラブルシューティング](/ja/dbms/tables/tag/constraints-errors-troubleshooting/)でタグと時刻の条件、軸の型を確認 |
| 長期間の時間別統計が必要 | [ROLLUP](/ja/dbms/tables/rollup/) で自動集計と区間ごとの再構築を選択 |

## 実習とサポート範囲 {#exercises-and-supported-operations}

各文書は個別の実習用テーブルを使います。準備用 SQL のテーブルがすでにある場合はほかの業務用オブジェクトかを確認し、勝手に削除しないでください。正常な例と失敗を確認する例は分けて実行し、整理用 SQL はその実習で作成したオブジェクトだけに適用します。

TAG DATA UPDATE は Standard Edition 専用です。自動重複チェックの期間、METADATA ALTER、LSL/USL の個別操作もエディションごとの対応範囲を確認します。
SQL INSERT と Append の応答、格納バッファへの反映、インデックスや統計の処理のタイミングは[入力した値が見える時点](/ja/dbms/architecture/visibility/)で区別します。
