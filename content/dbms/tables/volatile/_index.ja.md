---
type: dbms
title: VOLATILE テーブル
weight: 60
toc: true
description: 複数の接続で共有する最新の機器状態を更新し、サーバー再起動後に元データからキャッシュを再構築します。
nextstep: tables/volatile/overview-use-criteria
aliases:
  - /dbms/volatile-table-usage/
  - /dbms-9.0/volatile-table-usage/
---

{{< dbms_since >}}

**VOLATILE テーブル**はサーバーの稼働中に複数の接続が同じ行を読み書きできるよう、メモリー上に行を保持します。再起動後に原本から再構築できる状態の共有に適しています。

現場のダッシュボードに必要なのは機器ごとの最新状態だけです。計測履歴は [TAG](/ja/dbms/tables/tag/) や [LOG](/ja/dbms/tables/log/) に残し、再計算できる現在の状態を VOLATILE に置くと、複数の接続から同じ値を読めます。

{{< callout type="warning" >}}
サーバーを再起動すると**テーブル定義は残り、行は消えます**。1 つの接続を閉じても行はそのまま残ります。ダッシュボードを開き直す前に元データから状態を読み込み、機器数と直近の測定時刻を確認してください。
{{< /callout >}}

{{< dbms-path "状態キャッシュの作成" "[元データを確認](/ja/dbms/tables/volatile/overview-use-criteria/)" "[キーを設計](/ja/dbms/tables/volatile/table-structure-schema/)" "[テーブル作成](/ja/dbms/tables/volatile/create-alter-drop/)" "[状態を更新](/ja/dbms/tables/volatile/data-input-mutation/)" "[検索](/ja/dbms/tables/volatile/query-analysis/)" >}}

<a id="operational-checks-ref"></a>

## 運用中の確認事項 {#operational-checks}

{{< dbms-cards >}}
tables/volatile/operations-lifecycle|再起動後のキャッシュ再構築|基準時刻を決めて元データを取り込み、収集を再開
tables/volatile/index-performance|機器 ID と名前で検索|主キーと REDBLACK インデックスを比較しメモリ使用量を確認
tables/volatile/constraints-errors-troubleshooting|空の結果とメモリ不足|再起動、共有上限、キーと更新条件を確認
tables/lookup/overview-use-criteria|再起動後も残るマスター|設備の場所や設定など、復元の基になる情報を保存
{{< /dbms-cards >}}
