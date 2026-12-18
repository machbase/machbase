---
type: dbms-v2
title: "SDK と実行方法の選択"
weight: 90
toc: true
original: /ja/dbms/reference/ai-agent-reference/sdk-api-selection-rules/
description: "接続、データ収集、SQL 実行、同じセッションでの診断に使うインターフェースを比較します。"
nextstep: reference/ai-agent-reference/operations-checklist
---

{{< dbms_since >}}

> ファイルの検査結果には拒否された行が 3 行あります。
> 同じユーザーで `V$INSERT_ERRORS` を照会したのに、なぜ何も表示されないのですか。

接続プールを使うアプリでは、まず **検査を実行した接続とエラーを照会した接続が同じか** を確認してください。同じアカウントでも、接続を借り直すと直前の診断情報が見えない場合があります。

{{< v2-path "1 回のアプリ要求内で診断を読む" "接続を 1 本借りる" "検査の実行" "要約を読んで閉じる" "拒否理由の確認" "接続の返却" >}}

[クライアント別の呼び出し例](/ja/dbms-v2/files/read/clients/#validate-client)で、`VALIDATE` の結果 1 行を読んで同じ接続でエラーを確認する手順を比較します。

## 選択順序 {#steps-for-choosing-an-sdk}

1. [連携方法の選択](/ja/dbms-v2/connect/selection-integration-method/)で、使用する言語とフレームワークに合う API を探します。
2. 処理単位に合わせて機能を選びます。連続収集には Append、複数の変更の一括確定にはトランザクション、繰り返し実行する SQL にはプリペアドステートメントと位置指定または名前指定のバインドが必要になることがあります。
3. [SDK の対応範囲](/ja/dbms-v2/connect/sdk-support-scope/)で、メタデータ取得や AUTH KEY などの必要な機能が **現在インストールしているドライバー** に含まれるか確認します。
4. 以下の言語別ページで、サーバーへの接続方法、オプション、結果の型、エラー処理を照合します。

| 環境 | 接続後に確認する動作 |
|---|---|
| [C/C++ SQLCLI と ODBC](/ja/dbms-v2/connect/cli-odbc/) | SQL を実行したステートメントハンドルと診断を読むハンドルが一致しているか確認します。 |
| [Java JDBC](/ja/dbms-v2/connect/jdbc/) | プールから借りた `Connection` を 1 本維持し、直前の `ResultSet` を閉じてから次の文を送ります。 |
| [Python](/ja/dbms-v2/connect/python/) | 開いている `conn` でカーソルを作成します。`dictionary=False` の場合は、列番号を使ってタプルから値を読み取ります。 |
| [Node.js と TypeScript](/ja/dbms-v2/connect/node-js-typescript/) | 同じ `conn` で `await` を使って結果を受け取り、診断を読んでから `end()` を呼び出します。 |
| [.NET](/ja/dbms-v2/connect/net-connector/) | 同じ `MachConnection` を維持し、各コマンドのリーダーを閉じます。必要な機能に対応する `PROTOCOL` を確認します。 |
| [Go](/ja/dbms-v2/connect/go/#session) | `sql.DB` から `db.Conn(ctx)` で接続を 1 本確保し、照会が終わったら返却します。 |

[サーバーとドライバーの互換性](/ja/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/)を確認するときは、SDK パッケージのバージョン、接続プロトコル、サーバーのバージョンを別々に記録してください。

## ファイルの検査結果を読む例 {#example-of-reading-file-validation-results}

{{< dbms_since "v9.0.0" >}}

[5 行の入力実習](/ja/dbms-v2/ingestion/validate-load/#validate)で検査を実行したアプリを例にします。

| 順序 | 同じ物理接続で行う操作 | 実習の期待結果 |
|---|---|---|
| 1 | `VALIDATE COPY` の要約行を読む | 合格 2 行、拒否 3 行、実際の挿入 0 行 |
| 2 | 結果を閉じて `V$INSERT_ERRORS` を照会 | 長さ超過、数値変換の失敗、キー重複が各 1 件 |
| 3 | 入力元の位置と原因を記録し、対象の行数を確認 | 空のテーブルに対する検査だけなので 0 行 |
| 4 | 診断を確認してから接続を返却 | 次のリクエストの結果と区別 |

次の検査や、エラーを収集するロードで直前の診断情報が置き換わることがあります。通常のロード後も以前の結果が残る場合があるため、実際の保存件数はその実行の影響行数と対象テーブルの照会で確認します。[エラー行の位置](/ja/dbms-v2/ingestion/validate-load/#locate)を残しておけば、成功済みの行を再送せずに不正な行だけを修正できます。

## 入力型が未確定の場合 {#resolve-ambiguous-inputs}

{{< dbms_since "v9.0.0" >}}

`SELECT ?` のように SQL だけで型を決められない場合、準備時に `UNKNOWN` と表示されることがあります。実行時にも型が決まらなければ `ERR-02851` が発生します。

DATE が必要な位置では、JDBC の `setNull(1, Types.DATE)` のように型付きの NULL を渡すか、`CAST(? AS DATE)` のように SQL で型を示します。実行値で型が変わるプリペアドステートメントでは、[実行後の結果メタデータ](/ja/dbms-v2/connect/concepts-common/#param90)を再確認してください。[入力型の推論](/ja/dbms-v2/connect/concepts-common/#bind90)では、同じ文を値だけ変えて実行した結果を確認できます。
