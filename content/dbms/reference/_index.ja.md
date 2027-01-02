---
type: dbms
title: "システムリファレンス"
weight: 160
toc: true
description: "運用中に見つけた名前や番号から、設定値、カタログ、コマンドラインオプション、エラーへの対処を調べます。"
aliases:
  - /dbms-9.0/reference/
---

**システムリファレンス**では、サーバーの設定、管理するオブジェクト、実行中の処理を調べる方法を説明します。設定ファイルの値と稼働中のサーバーが使う値が異なる場合があります。

接続数が増えたら `V$SESSION` で実際の接続を、`V$PROPERTY` で適用中の上限を確認します。テーブルや索引の定義は `M$` カタログ、起動状態は `machadmin` で調べます。失敗時はエラー番号から原因と対処方法を探します。

{{< dbms-path "接続上限の確認手順" "接続 · V$SESSION" "適用値 · V$PROPERTY" "設定ファイルと照合" "反映を確認" >}}

{{< dbms_since >}} 設定、コマンド、カタログには 8.5 以降の履歴を掲載しています。各項目の初回対応バージョンとサポート終了の表示を確認してください。

{{< dbms-cards >}}
reference/configuration|設定キーを探す|既定値、範囲、変更後の再起動の要否
reference/system-catalog|V$ と M$SYS|確認できる状態、列、ビューごとの参照範囲
reference/command-line-tools|コマンドラインツール|サーバーの制御、ファイルの入力、SQL の実行、クラスタの管理
reference/error-codes|エラー番号|原因別の診断とバージョン別のメッセージ
reference/sqlstate|SQLSTATE|SDK が返したエラー状態を照合
reference/support-scope-constraints|エディションとバージョン|テーブル別の対応状況、動作の変更、移行方法
{{< /dbms-cards >}}

## 名前だけがわかっている場合 {#if-you-only-know-the-name}

| 手がかり | 確認項目 |
|---|---|
| `PORT_NO` などの設定キー | [設定一覧](/ja/dbms/reference/configuration/configuration/) → [動的変更](/ja/dbms/operations/admin/alter-system/) |
| `V$INSERT_ERRORS` などのビュー | [仮想テーブルの詳細](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors) |
| `M$SYS_COLUMNS` などのスキーマ情報 | [メタテーブル](/ja/dbms/reference/system-catalog/meta/) |
| `machadmin` | [オプションと実行場所](/ja/dbms/reference/command-line-tools/machadmin/) |
| `ERR-` で始まる番号 | [症状別の解決方法](/ja/dbms/troubleshooting/faq/) → [エラー一覧](/ja/dbms/reference/error-codes/) |
| `SELECT`、`COPY` などの SQL キーワード | [構文図](/ja/dbms/sql/grammar/)と [SQL 構文索引](/ja/dbms/sql/syntax/) |
| 関数名 | [関数名と用途](/ja/dbms/sql/functions/) → [入力データ](/ja/dbms/sql/functions/sample-data/) |
| SDK メソッド | [言語別の連携](/ja/dbms/connect/) |

<a id="sqlstate"></a>

{{< dbms_since "v9.0.0" >}} 同じ SQLSTATE でもサーバーのエラー番号が異なる場合があります。
たとえば `21000` は単一行サブクエリのエラーでも時系列の同順位でも使われます。[エラーの発生箇所と詳細コード](/ja/dbms/reference/error-codes/#sqlstate)も確認してください。

## 自動化とドキュメント検索 {#automation-and-documentation-search}

機械可読ファイルとバージョンの判定基準は [AI エージェント向けリファレンス](/ja/dbms/reference/ai-agent-reference/)を参照してください。[マニュアル全体のマップ](/ja/dbms/reference/manual-map/)ではトピック別の目次を展開できます。
