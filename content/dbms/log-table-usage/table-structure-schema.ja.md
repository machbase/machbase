---
type: docs
title: '7.2 テーブル構造とスキーマ'
weight: 20
toc: true
aliases:
  - /dbms-9.0/log-table-usage/table-structure-schema/
---

{{< dbms_since >}}

メッセージ全体を1つのカラムに格納すれば、収集をすぐに開始できます。
しかし、後から機器別のエラー件数を求めるために毎回原文を解析すると、クエリが複雑になります。
この節では、原文を保持しつつ、繰り返し検索・集計する値を別カラムに取り出す方法を説明します。

<a id="log-table-design"></a>
<a id="log-table-design-design-schema-log"></a>

<a id="발생-시각-검색-필드-원문을-나눕니다"></a>

## カラム構成

次は、セキュリティイベントを1件保存して確認する独立した実習です。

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

`evt-0001`の1行とポート`65535`が返されます。
ここでの`event_id`は追跡用の値であり、重複入力を防ぐキー制約ではありません。

`event_time`には、入力元が記録した発生時刻を保存します。
自動カラムの`_arrival_time`をDDLで再宣言しないでください。
ネットワーク遅延や一括移行があると、2つの時刻が異なるのは自然なことです。

<a id="문자열은-길이와-사용-목적을-함께-봅니다"></a>

## データ型の選択

| 値 | 選択する型 | 確認事項 |
|---|---|---|
| デバイス名・短いコード・イベントID | `VARCHAR(n)` | LOGの宣言範囲は1～32,767バイトであり、文字数ではない |
| 長い原文メッセージ | `TEXT` | 最大64MiB。原文自体のソート・グループ化は未サポート |
| エラーの重要度・小さなコード | `SHORT`または`INTEGER` | 各コードの意味を収集側と検索側で統一 |
| ポート | `INTEGER` | `USHORT`の65535はNULLの予約値のため、ポート全範囲には不適切 |
| 累積バイト数 | `LONG` | 想定最大値とNULLの予約値を確認 |
| アドレス | `IPV4`または`IPV6` | アドレス形式と元の文字列の保存要否を区別 |

LOGでは、VARCHARとTEXTの両方でKEYWORDインデックスによる単語検索が可能です。
全文検索を行うという理由だけで、短いコードまでTEXTにする必要はありません。

文字列長には注意が必要です。`VARCHAR(100)`は韓国語100文字を意味しません。
UTF-8サンプルのバイト数を確認し、長さを超える値を実際の入力方法で送ってください。
長さ超過が切り詰めとエラーのどちらになるかは、使用するSDKやロードツールも含めて確認する必要があります。

<a id="정렬집계할-값은-별도로-둡니다"></a>

## ソート・集計用カラム

上のスキーマでは、`device`・`severity`を検索条件と集計基準に使用し、
`message`を原文の読み取りや単語検索に使用します。
`ORDER BY message`や`GROUP BY message`のようにTEXT自体を対象にするとエラーになります。
メッセージ全体をソートするより、デバイス、エラーコード、発生時刻から実際に必要な基準を決めてください。

KEYWORDインデックスは、形態素解析器や検索スコアに基づく検索エンジンと同じものではありません。
単語検索と原文の部分文字列検索の違いは、[テキスト検索](../text-search-keyword-index/)で確認できます。

<a id="스키마가-바뀌면-입력-쪽도-함께-확인하세요"></a>

## スキーマ変更と入力マッピング

LOGはカラムの追加・削除・名前変更と、限定的な属性変更をサポートしています。
ただし、保存した行の値をUPDATEで変更できるわけではありません。
特にカラム順に送信するAppenderとCSVマッピングはDDL変更の影響を受けるため、変更時刻と入力プログラムの展開を併せて計画してください。

実習テーブルを削除してから、[カラム変更の実習](../create-alter-drop/)に進みます。

```sql
DROP TABLE ch7_schema;
```

どの値をカラムに取り出すべきか迷う場合は、実際に答える必要がある問いを書き出してください。
その問いをSQLで表現すると、必要なカラムも明確になります。

## 状態と予定の列

{{< dbms_since "v9.0.0" >}}

収集時点は DATETIME、現地の営業日は DATE に保存するとセッション地域を変えても営業日が保たれます。

[型の範囲と制約](../../reference/sql/types/)
