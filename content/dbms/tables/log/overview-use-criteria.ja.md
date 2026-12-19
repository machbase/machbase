---
type: dbms
title: LOG テーブルを選ぶ基準
weight: 10
toc: true
description: 再接続、アラーム、メッセージの受信など、イベントごとに 1 行を記録する LOG が適する場合を確認します。
nextstep: tables/log/table-structure-schema
aliases:
  - /dbms/log-table-usage/overview-use-criteria/
  - /dbms-9.0/log-table-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

機器が「接続切断」と「再接続」を順に送ってきました。昨夜何回切断したかを知るには両方の記録が必要です。LOG では**イベント 1 件につき 1 行**を追加し、後から時刻やメッセージで探せます。

現在の接続状態 1 件だけを更新し続けるなら [VOLATILE](/ja/dbms/tables/volatile/) や [LOOKUP](/ja/dbms/tables/lookup/) を、機器別の温度履歴や区間ごとの統計が中心なら [TAG](/ja/dbms/tables/tag/) を検討してください。

<a id="overview-log-characteristics"></a>

<a id="log-table-characteristics-ref"></a>

## LOG テーブルの特性 {#log-table-characteristics}

LOG はアプリケーションエラー、セキュリティ機器の遮断記録、作業の開始と終了の履歴など、イベントを 1 件ずつ追加するデータに適しています。ユーザー列のほかに `_arrival_time` が自動で作成され、時間範囲の条件とメッセージ検索を組み合わせられます。

次の例で、イベント発生時刻と入力時刻の違いを確認します。

```sql
CREATE LOG TABLE ch7_overview (
    event_time DATETIME,
    device     VARCHAR(32),
    message    VARCHAR(128)
);

INSERT INTO ch7_overview VALUES (
    TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    'DEV-01', 'connection restored'
);

SELECT _arrival_time, event_time, device, message FROM ch7_overview;

DROP TABLE ch7_overview;
```

空の実習用テーブルに上の入力を 1 回実行すると、`DEV-01` の `connection restored` が 1 行表示されます。`event_time` は 2026 年 1 月 1 日午前 10 時に固定され、`_arrival_time` は実行時のサーバー時刻で変わります。
到着時刻を直接指定する方法と時刻逆転時の補正規則は[時刻モデル](/ja/dbms/tables/log/arrival-time-model/)を確認してください。

<a id="overview-log-use-criteria"></a>

<a id="when-to-use-this-table-ref"></a>

## 選択基準 {#when-to-use-this-table}

「過去 1 時間のエラー」「この IP アドレスからのリクエスト」「timeout を含むメッセージ」を頻繁に探し、保存後の行を修正する必要がなければ、まず LOG を検討してください。
継続入力には Append API、初期データや複数ファイルの一括入力にはロードツールを使えます。

入力後に更新できないことだけで、監査データの改ざん防止が保証されるわけではありません。削除権限、アクセス制御、保持ポリシー、バックアップは別途設計する必要があります。

再送には注意が必要です。同じイベントを再送すると、別の行として保存される場合があります。LOG には PRIMARY KEY・UNIQUE 制約がないため、自動的な重複排除は期待できません。
元のイベント ID を保持し、収集段階で再試行と重複処理のポリシーを定めてください。

<a id="overview-log-not-use"></a>

<a id="comparison-with-other-tables-ref"></a>

## 他のテーブルとの比較 {#comparison-with-other-tables}

| 主な用途 | 最初に検討するテーブル | 判断基準 |
|---|---|---|
| センサー名ごとの測定値と時系列集計 | TAG | 名前・時間軸による検索と ROLLUP が中心 |
| 機器名・設置場所などの現在のマスターデータ | LOOKUP | 小規模な参照データを検索・更新 |
| 注文状態の変更・行削除・トランザクション処理 | TRANSACTION | 行を更新し、取引単位で処理 |
| 再起動後に失われてもよいメモリ上の状態 | VOLATILE | 永続保存する元のログから分離 |

LOG は一般的な`UPDATE`と任意条件の`DELETE WHERE`をサポートしていません。訂正イベントを追加する設計は可能ですが、元の ID と訂正理由を保存し、検索時にどの訂正を反映するかをアプリケーションで決める必要があります。
更新が日常的に発生する業務では、最初から別のテーブルを使うほうが明確です。

<a id="overview-log-design-flow"></a>

<a id="design-criteria-ref"></a>

## 設計基準 {#design-criteria}

分析に必要なのが発生時刻か収集時刻かを、まず区別します。続いて、デバイス・重要度・IP など、頻繁に使用する条件を決めてください。これらの値は毎回原文から切り出すより、別列に格納するとクエリを理解・管理しやすくなります。
保持期間もこの段階で決めてください。入力方法だけを用意して削除を後回しにすると、ディスク使用量が増え続けます。

次の[スキーマ設計](/ja/dbms/tables/log/table-structure-schema/)では、これらの観点を実際の列に反映します。
選択に迷う場合は、代表的なイベント数件と頻繁に使用するクエリを並べて比較してください。
