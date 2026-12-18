---
type: dbms-v2
title: "システムリファレンス"
weight: 160
toc: true
original: /ja/dbms/reference/
description: "運用中に見つけた名前や番号から、設定値、カタログ、コマンドラインオプション、エラーへの対処を調べます。"
---

{{< dbms_since >}} 設定、コマンド、カタログには 8.5 以降の履歴を掲載しています。各項目の初回対応バージョンとサポート終了の表示を確認してください。

{{< v2-cards >}}
reference/configuration|設定キーを探す|既定値、範囲、変更後の再起動の要否
reference/system-catalog|V$ と M$SYS|確認できる状態、列、ビューごとの参照範囲
reference/command-line-tools|コマンドラインツール|サーバーの制御、ファイルの入力、SQL の実行、クラスタの管理
reference/error-codes|エラー番号|原因別の診断とバージョン別のメッセージ
reference/sqlstate|SQLSTATE|SDK が返したエラー状態を照合
reference/support-scope-constraints|エディションとバージョン|テーブル別の対応状況、動作の変更、移行方法
{{< /v2-cards >}}

## 名前だけがわかっている場合 {#if-you-only-know-the-name}

| 手がかり | 確認項目 |
|---|---|
| `PORT_NO` などの設定キー | [設定一覧](/ja/dbms-v2/reference/configuration/configuration/) → [動的変更](/ja/dbms-v2/operations/admin/alter-system/) |
| `V$INSERT_ERRORS` などのビュー | [仮想テーブルの詳細](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors) |
| `M$SYS_COLUMNS` などのスキーマ情報 | [メタテーブル](/ja/dbms-v2/reference/system-catalog/meta/) |
| `machadmin` | [オプションと実行場所](/ja/dbms-v2/reference/command-line-tools/machadmin/) |
| `ERR-` で始まる番号 | [症状別の解決方法](/ja/dbms-v2/troubleshooting/faq/) → [エラー一覧](/ja/dbms-v2/reference/error-codes/) |
| `SELECT`、`COPY` などの SQL キーワード | [構文図](/ja/dbms-v2/sql/grammar/)と [SQL 構文索引](/ja/dbms-v2/sql/syntax/) |
| 関数名 | [関数名と用途](/ja/dbms-v2/sql/functions/) → [入力データ](/ja/dbms-v2/sql/functions/sample-data/) |
| SDK メソッド | [言語別の連携](/ja/dbms-v2/connect/) |

{{< dbms_since "v9.0.0" >}} 同じ SQLSTATE でもサーバーのエラー番号が異なる場合があります。
たとえば `21000` は単一行サブクエリのエラーでも時系列の同順位でも使われます。[エラーの発生箇所と詳細コード](/ja/dbms-v2/reference/error-codes/#sqlstate)も確認してください。

## 自動化とドキュメント検索 {#automation-and-documentation-search}

機械可読ファイルとバージョンの判定基準は [AI エージェント向けリファレンス](/ja/dbms-v2/reference/ai-agent-reference/)を参照してください。[マニュアル全体のマップ](/ja/dbms-v2/reference/manual-map/)ではトピック別の目次を展開できます。
