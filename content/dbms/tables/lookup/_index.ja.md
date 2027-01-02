---
type: dbms
title: LOOKUP テーブル
weight: 50
toc: true
description: センサーや設備のマスターを保存し、主キー、メモリ使用量、測定値との結合、基準変更の影響を確認します。
nextstep: tables/lookup/overview-use-criteria
aliases:
  - /dbms/lookup-table-usage/
  - /dbms-9.0/lookup-table-usage/
---

{{< dbms_since >}}

**LOOKUP テーブル**はコードや名前をキーに、多くの記録で共通して使う基準情報を参照するテーブルです。測定のたびにメーカーと型式を保存する代わりに、照会時に機器番号で基準表と結合できます。

センサー `TEMP-01` の測定値は毎秒届きますが、設置場所、単位、稼働状態の変更はときどきです。こうした**現在のマスターデータ**を LOOKUP に格納し、センサー名で計測履歴と結合します。
サーバーを再起動しても情報は保持され、クエリはメモリに読み込んだ全行とインデックスを使います。

{{< dbms-path "センサーのマスター作成" "[保存範囲を決定](/ja/dbms/tables/lookup/overview-use-criteria/)" "[キーと列を設計](/ja/dbms/tables/lookup/table-structure-schema/)" "[テーブル作成](/ja/dbms/tables/lookup/create-alter-drop/)" "[属性を変更](/ja/dbms/tables/lookup/data-input-mutation/)" "[測定値と結合](/ja/dbms/tables/lookup/query-analysis/)" >}}

{{< dbms-cards >}}
tables/lookup/primary-key-policy|設備ごとにキーを決める|名称が変わる機器、製品と地域で決まる価格
tables/lookup/sequence-column|番号を発行する|NEXTVAL で採番し、100 を直接入力した後の番号を確認
tables/lookup/json-column-query|機器設定を検索する|JSON のパスから単位とアラームのしきい値を読み、数値を比較
tables/lookup/predicate-update-delete|複数の行をまとめて変更|場所・状態で件数を調べ、状態更新と廃止設備の削除を実行
{{< /dbms-cards >}}

<a id="check-results-after-updating-reference-data-ref"></a>

## マスター変更後の結果を確認する {#check-results-after-updating-reference-data}

| 状況 | 確認する内容 |
|---|---|
| しきい値の変更で昨日の測定値もアラーム表示になる | [コード、設備、しきい値の例](/ja/dbms/tables/lookup/patterns-scenarios/)で現在の基準と当時の基準の違いを確認 |
| センサー名のほか場所でも頻繁に検索 | [主キーとセカンダリインデックス](/ja/dbms/tables/lookup/index-performance/)でメモリ使用量を考慮 |
| サーバーの再起動またはバックアップからの復元 | [運用と復旧](/ja/dbms/tables/lookup/operations-lifecycle/)で代表的なキーと結合結果を照合 |
| 主キー、メモリ、変更のエラー | [エラー番号と対処法](/ja/dbms/tables/lookup/constraints-errors-troubleshooting/)で制約を確認 |

再起動後に元データから再構築できる一時的な状態には [VOLATILE](/ja/dbms/tables/volatile/) を、複数の業務変更をまとめて確定または取り消す場合は [TRANSACTION](/ja/dbms/tables/transaction/) を検討してください。
