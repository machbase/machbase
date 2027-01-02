---
type: dbms
title: LOG テーブル
weight: 30
toc: true
description: アラームとイベントを追記し、発生時刻と到着時刻、キーワード検索、保存期間の境界を区別します。
nextstep: tables/log/overview-use-criteria
aliases:
  - /dbms/log-table-usage/
  - /dbms-9.0/log-table-usage/
---

{{< dbms_since >}}

**LOG テーブル**は通信メッセージや機器の警報など、個々のイベントを 1 行ずつ蓄積します。サーバーの受信時刻は `_ARRIVAL_TIME` で確認できます。発生時刻も必要なら入力データに別の時刻列を設けます。

工場の通信が途切れ、復旧後に昨日の機器アラームが今日届きました。障害の発生順に原因を探るには発生時刻を、たった今収集された記録を探すには到着時刻を使います。
LOG はアラームや再接続の記録を 1 件ずつ新しい行として追加します。

{{< dbms-path "初めてのログ分析" "[1 行の意味](/ja/dbms/tables/log/overview-use-criteria/)" "[原文と検索列](/ja/dbms/tables/log/table-structure-schema/)" "[テーブル作成](/ja/dbms/tables/log/create-alter-drop/)" "[イベント入力](/ja/dbms/tables/log/data-input-mutation/)" "[期間で検索](/ja/dbms/tables/log/query-analysis/)" >}}

<a id="start-with-the-records-you-need-ref"></a>
<a id="start-with-the-records-you-need-ref-2"></a>

## 探したい記録から選ぶ {#start-with-the-records-you-need}

{{< dbms-cards >}}
tables/log/arrival-time-model|遅れて届いたアラーム|event_time と _arrival_time の比較と時刻逆転時の動作
tables/log/text-search-keyword-index|単語・部分文字列の検索|timeout と pretimeout で SEARCH、ESEARCH、LIKE、正規表現を比較
tables/log/regex-network-query|ネットワーク記録|IPV4・IPV6 の範囲と CIDR、ポート 65535 の格納
tables/log/patterns-scenarios|アプリケーションの障害分析|同じサーバーで同じ時間帯に発生したエラーを探し、重要度別に集計
{{< /dbms-cards >}}

| 運用中の状況 | 確認する文書 |
|---|---|
| 入力した単語が検索結果にない | [インデックスの選択と反映のタイミング](/ja/dbms/tables/log/index-performance/) |
| 保存期間を過ぎた記録を削除する | [削除の境界と保存ポリシー](/ja/dbms/tables/log/operations-lifecycle/) |
| UPDATE が拒否される、または重複入力がある | [LOG の制約とエラー対処](/ja/dbms/tables/log/constraints-errors-troubleshooting/) |

<a id="practice-environment-ref"></a>

## 実習環境 {#practice-environment}

特に記載がなければ、SQL は Machbase 9.0 Standard Edition の実習環境で実行します。テーブルとインデックスを作成できるアカウントを使ってください。
Cluster Edition では [エディションごとの違い](/ja/dbms/reference/support-scope-constraints/edition/)と該当する運用手順も確認します。

実習用オブジェクトは`ch7_`で始まります。各節で必要なテーブルを作成するため、他の節を実行せずに進められます。同じ節を再実行する場合は、最後のクリーンアップ SQL まで実行したことを確認してください。
意図的に失敗する SQL は通常の実習と分離しています。

`DELETE` と `TRUNCATE` はデータを削除し、`DROP` はテーブル定義も削除します。ここで作成した実習用オブジェクトの名前を確認してから削除してください。
