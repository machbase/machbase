---
type: dbms
title: LOG の入力・検索・削除エラーを診断する
weight: 80
toc: true
description: 時刻の補正、イベントの重複、KEYWORD インデックス、個別削除の制約、保存ポリシーを症状ごとに確認します。
nextstep: tables/log/patterns-scenarios
aliases:
  - /dbms/log-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/log-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since >}}

ログが消えたように見えたら、再入力する前に保存されたイベント ID と時刻を確認してください。同じパケットを再送すると、正常に格納された行まで重複することがあります。

| 症状 | 最初の確認項目 |
|---|---|
| 発生時刻と検索に使った時刻が異なる | [到着時刻と時刻逆転の補正](/ja/dbms/tables/log/arrival-time-model/) |
| 元の文字列はあるが単語検索に出ない | [トークン分割と韓国語検索](/ja/dbms/tables/log/text-search-keyword-index/#korean-tokenization-ref) |
| 特定 ID の修正や削除が拒否される | [LOG で使える機能](#limitations-log) |
| 想定と異なる日付の行が削除された | [保存範囲の境界](#troubleshoot-retention-policies-ref) |

<a id="limitations-log"></a>
<a id="feature-support-ref"></a>

<a id="feature-support-ref-2"></a>

## 機能のサポート範囲 {#feature-support}

| 要求 | LOG の対応 | 代替方法 |
|---|---|---|
| 一般的な UPDATE | 非対応 | 訂正イベントを設計するか、更新可能なテーブルを選択 |
| 任意条件の DELETE WHERE | 非対応 | BEFORE・OLDEST・EXCEPT を使用するか、モデルを変更 |
| PRIMARY KEY・UNIQUE 制約 | 非対応 | 収集段階で重複を処理するか、別のテーブルを選択 |
| 値・範囲インデックス | LSM をサポート | 型と条件に合わせて選択 |
| 単語検索 | KEYWORD をサポート | VARCHAR・TEXT に作成し、SEARCH・ESEARCH を使用 |
| 分析用 BITMAP インデックス | 対応条件内で使用 | 型・エンコーディング・値の分布を確認 |
| TEXT 自体の ORDER BY・GROUP BY | Standard で対応 | OVER 内の [ORDER BY TEXT](/ja/dbms/sql/syntax/window-function-over-syntax/#text-partition) は ERR-02353。長い値のソート・集計コストを確認 |

<a id="diagnosis-by-symptom-ref"></a>

## 症状別の診断 {#diagnosis-by-symptom}

| 症状 | 最初の確認事項 | 対処 |
|---|---|---|
| 指定した到着時刻と保存時刻が異なる | 直前の時刻と TIME_INVERSION_MODE | 補正の有無を確認し、発生時刻は別に保持 |
| SEARCH でインデックス関連エラー | 対象列の KEYWORD インデックス | 型・テーブル・インデックス名を確認 |
| 単語があるのに検索できない | SEARCH のトークンと LIKE の部分文字列の違い | 元の 1 行で両方の結果を比較 |
| インデックス作成後も検索が遅い | 実行計画・構築状態・時間範囲 | 反映状態を確認後、代表的な負荷を測定 |
| 列長の変更に失敗 | 既存の型と新しい長さ | VARCHAR の拡張のみ使用し、最大長を確認 |
| MINMAX の変更に失敗 | 可変長型かどうか | LOG で対応する固定長列のみを対象にする |
| NOT NULL への変更に失敗 | 既存の NULL 行 | 既存データの検査と NOCHECK の意味を区別 |
| 同じイベントが複数表示される | 元の ID・再試行・ファイル再処理 | 再送規則を確認。任意の行を削除する方法では解決不可 |
| DDL 実行中にリソース使用中エラー | 入力や照会と DDL の競合 | 実行時刻を調整して再確認 |

次のクエリで設定を確認します。`SHOW INDEXES` は machsql のコマンドです。SDK ではその前の `SELECT` だけを実行してください。

```sql
SELECT NAME, VALUE FROM V$PROPERTY
 WHERE NAME IN ('DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE', 'TABLE_SCAN_DIRECTION');
```

```text
SHOW INDEXES;
```

設定の確認と変更は別の操作です。原因を特定する前に、本番サーバーのグローバル設定を変更しないでください。

<a id="reproduce-and-resolve-errors-ref"></a>

## エラーの再現と解決 {#reproduce-and-resolve-errors}

```sql
CREATE LOG TABLE ch7_error (event_id INTEGER, message TEXT);
INSERT INTO ch7_error VALUES (1, 'connection timeout');
SELECT event_id, message FROM ch7_error;
```

結果は 1 行です。以下の SQL はいずれも意図的に失敗させる例です。正常な実習とは分けて、確認したい文だけを実行してください。

```sql
-- KEYWORD インデックスがない状態です。
SELECT event_id FROM ch7_error WHERE message SEARCH 'timeout';

-- LOG は一般的な UPDATE・条件付き DELETE をサポートしていません。
UPDATE ch7_error SET message = 'fixed' WHERE event_id = 1;
DELETE FROM ch7_error WHERE event_id = 1;

-- TEXT を VARCHAR に変換するコマンドではありません。
ALTER TABLE ch7_error MODIFY COLUMN (message VARCHAR(4096));
```

| 確認する文 | 想定エラー | 原因と次の対応 |
|---|---|---|
| `SEARCH 'timeout'` | `ERR-02116` | 単語インデックスがありません。以下で KEYWORD インデックスを作成します。 |
| `UPDATE … SET message` | `ERR-02278` | LOG の既存行は変更できません。元の ID とともに訂正イベントを記録します。 |
| `DELETE … WHERE event_id = 1` | `ERR-02189` | LOG では任意の条件で個別の行を削除できません。[期間ごとの整理](/ja/dbms/tables/log/operations-lifecycle/)で削除範囲を確認します。 |
| `MODIFY COLUMN … VARCHAR(4096)` | `ERR-02090` | 元の列は TEXT です。この構文は既存の VARCHAR の長さを増やすときだけ使います。 |

インデックスを作成し、サポートされる検索方法で確認します。

```sql
CREATE INDEX ch7_error_msg ON ch7_error(message) INDEX_TYPE KEYWORD;
EXEC TABLE_FLUSH(ch7_error);
EXEC INDEX_FLUSH(ch7_error);

SELECT event_id, message FROM ch7_error
 WHERE message SEARCH 'timeout'
 ORDER BY event_id;

DROP TABLE ch7_error;
```

1 番の行が返ります。Standard Edition では TEXT の並べ替えとグループ化に対応しますが、KEYWORD インデックスとは別の機能です。LOG で通常の UPDATE は使えません。

<a id="troubleshoot-retention-policies-ref"></a>

## 保存ポリシーの診断 {#troubleshoot-retention-policies}

期限切れの行が残る場合は、適用ポリシー、実行周期、LAST_DELETED_TIME、実際の`_arrival_time`を合わせて確認してください。 `event_time`だけを見て削除失敗と判断しないでください。
関連する実習は[運用とデータライフサイクル](/ja/dbms/tables/log/operations-lifecycle/)にあります。

問題が続く場合は、サーバーバージョンと Edition、テーブル DDL、失敗した SQL、エラー全文、代表的な入力値を用意してください。パスワードと機密ログを伏せて共有してください。
全データを送るより、同じ症状を再現する小さな例のほうが原因の特定に役立ちます。
