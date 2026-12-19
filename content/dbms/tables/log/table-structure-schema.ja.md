---
type: dbms
title: LOG の原文と検索列を設計する
weight: 20
toc: true
description: メッセージ原文とイベント ID、機器、重要度、発生時刻、アドレスを分け、文字列の長さとポートの範囲を確認します。
nextstep: tables/log/create-alter-drop
aliases:
  - /dbms/log-table-usage/table-structure-schema/
  - /dbms-9.0/log-table-usage/table-structure-schema/
---

{{< dbms_since >}}

後で特定の機器のエラー件数を集計するなら、長いメッセージから毎回機器名を抽出しなくて済むように `device` と `severity` を別の列にします。詳細な分析に必要な元のメッセージも一緒に保存します。

| 確認したい内容 | 保存する列 |
|---|---|
| 同じイベントが再送されたか | 元の `event_id` と機器識別子 |
| いつ発生したか | `event_time` と[到着時刻](/ja/dbms/tables/log/arrival-time-model/)を区別 |
| どの機器のどの重大度か | 機器名、重大度、アドレス、整数型のポート |
| エラーの正確な文言は何か | `message` の原文と [KEYWORD インデックス](/ja/dbms/tables/log/text-search-keyword-index/) |

<a id="log-table-design"></a>
<a id="log-table-design-design-schema-log"></a>

<a id="column-layout-ref"></a>

## 列構成 {#column-layout}

次はセキュリティイベントを 1 件保存して確認する独立した実習です。

```sql
CREATE LOG TABLE ch7_schema (
    event_time DATETIME,
    event_id   VARCHAR(64),
    device     VARCHAR(32),
    severity   SHORT,
    src_ip     IPV4,
    dst_port   INTEGER,
    message    TEXT
);

INSERT INTO ch7_schema VALUES (
    TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    'evt-0001', 'FW-01', 3, '192.0.2.10', 65535,
    'connection blocked by policy'
);

SELECT event_id, device, severity, src_ip, dst_port, message
  FROM ch7_schema;
```

`evt-0001` の 1 行とポート `65535` が表示されます。ここでの `event_id` は追跡用の値で、重複入力を防ぐキー制約はありません。

`event_time` には元データに記録された発生時刻を格納します。自動で生成される列 `_arrival_time` を DDL で再度宣言しないでください。
ネットワークの遅延や一括移行があれば、発生時刻と到着時刻が異なるのは自然なことです。

<a id="choose-data-types-ref"></a>

## データ型の選択 {#choose-data-types}

| 値 | 選択する型 | 確認事項 |
|---|---|---|
| デバイス名・短いコード・イベント ID | `VARCHAR(n)` | LOG の宣言範囲は 1～32,767 バイトで、文字数とは異なる |
| 長い原文メッセージ | `TEXT` | 最大 64 MiB。Standard Edition では値全体を使った並べ替えとグループ化に対応 |
| 重大度や短いコード | `SHORT`または`INTEGER` | 各コードの意味を収集側と検索側で統一 |
| ポート | `INTEGER` | `USHORT`の 65535 は NULL の予約値のため、ポート全範囲には不適切 |
| 累積バイト数 | `LONG` | 想定最大値と NULL の予約値を確認 |
| アドレス | `IPV4`または`IPV6` | アドレス形式と元の文字列の保存要否を区別 |

LOG では、VARCHAR と TEXT の両方で KEYWORD インデックスによる単語検索が可能です。全文検索を行うという理由だけで、短いコードまで TEXT にする必要はありません。

文字列長には注意が必要です。`VARCHAR(100)`は韓国語 100 文字を意味しません。UTF-8 サンプルのバイト数を確認し、長さを超える値を実際の入力方法で送ってください。
長さ超過が切り詰めとエラーのどちらになるかは、使用する SDK やロードツールも含めて確認する必要があります。

<a id="columns-for-sorting-and-aggregation-ref"></a>

<a id="columns-for-sorting-and-aggregation-ref-2"></a>

## ソート・集計用列 {#columns-for-sorting-and-aggregation}

このスキーマでは `device` と `severity` を検索条件や集計キーに、`message` を原文の取得や単語検索に使います。Machbase 9.0 Standard Edition では `ORDER BY message` で TEXT 全体を並べ替え、`GROUP BY message` で原文が同じ行をグループ化できます。
メッセージの全文を対象にする必要があるか、機器、エラーコード、発生時刻だけで目的を満たせるかを確認してください。

KEYWORD インデックスは、形態素解析器や検索スコアに基づく検索エンジンと同じものではありません。単語検索と原文の部分文字列検索の違いは、[テキスト検索](/ja/dbms/tables/log/text-search-keyword-index/)で確認できます。

<a id="schema-changes-and-ingestion-mappings-ref"></a>

## スキーマ変更と入力マッピング {#schema-changes-and-ingestion-mappings}

LOG は列の追加・削除・名前変更と、限定的な属性変更をサポートしています。ただし、保存した行の値を UPDATE で変更できるわけではありません。特に列順に送信する Appender と CSV マッピングは DDL 変更の影響を受けるため、変更時刻と入力プログラムの展開を併せて計画してください。

実習テーブルを削除してから、[列変更の実習](/ja/dbms/tables/log/create-alter-drop/)に進みます。

```sql
DROP TABLE ch7_schema;
```

どの値を列に取り出すべきか迷う場合は、実際に答える必要がある問いを書き出してください。その問いを SQL で表現すると、必要な列も明確になります。

## 状態と予定の列 {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

収集時点は DATETIME、現地の営業日は DATE に保存するとセッション地域を変えても営業日が保たれます。

[型の範囲と制約](/ja/dbms/sql/types/)
