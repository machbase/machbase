---
type: dbms-v2
title: "エラー別の診断手順"
weight: 110
toc: true
original: /ja/dbms/reference/ai-agent-reference/error-resolution-map/
description: "複数の操作で返るエラー番号を手がかりに、失敗した操作固有の原因を特定します。"
nextstep: reference/error-codes
---

{{< dbms_since >}}

> `ERR-03038` が表示され、SYS アカウントでも SELECT に失敗します。アカウント権限を変更すべきですか。

3038 が表示されたら、まず **メッセージに `DBS storage` があるか** を確認してください。9.0 Standard の Express でストレージの点検結果が `SELECT=blocked` の場合は、SYS でもライセンスビューを照会できません。サーバーログで最後に成功した点検を探します。

| 確認した内容 | 次のステップ |
|---|---|
| `DBS storage` と `SELECT=blocked` | [Express ストレージの診断](/ja/dbms-v2/troubleshooting/express-3038/)に従い、点検時刻、パス、上限、使用量を照合 |
| 最新の記録が `Failed to measure Express` | 直近で成功した点検の記録から検索の許可・遮断状態を確認 |
| `DBS storage` を含まない 3038 | [エラー一覧](/ja/dbms-v2/reference/error-codes/)でメッセージ全文を読み、[ライセンス条件](/ja/dbms-v2/operations/license/)を確認 |
| サーバーに接続できない | [サーバーと接続の問題](/ja/dbms-v2/troubleshooting/server-connection/)で、まずアドレス、ポート、認証失敗を切り分ける |

ストレージの問題に対処したら、**次に成功した点検** の `SELECT=allowed` と実際の検索結果を確認します。警告が消えたことや一部の行を削除したことだけでは、検索が再開したかどうかは判断できません。

## SQL 実行の診断 {#diagnose-sql-execution}

{{< dbms_since "v9.0.0" >}}

| エラーまたは症状 | 最初に確認すること | 対処 |
|---|---|---|
| `ERR-02850` | 1 回のリクエストに複数の SQL 文を入れましたか。 | 一度に 1 文ずつ送ります。同じトランザクションでは同じ接続を維持します。 |
| `ERR-02851` | パラメーターの型を決める情報がありますか。 | [型を指定した NULL または CAST](/ja/dbms-v2/reference/ai-agent-reference/sdk-api-selection-rules/#resolve-ambiguous-inputs) を使います。 |
| `ERR-02857` | DDL の実行時にセーブポイントが残っていますか。 | 残す変更と取り消す変更を決めてから、セーブポイントを整理し、トランザクションを終了します。 |
| `ERR-02858` | 直前の検索のカーソルを閉じましたか。 | 必要な結果を読んでカーソルを閉じます。 |
| `ERR-02859` | Append セッションが開いたままですか。 | 入力セッションを閉じ、成功件数と失敗件数を確認します。 |
| `ERR-03044` | タイムゾーン名の入力に誤りがありますか。 | [タイムゾーンの設定](/ja/dbms-v2/query/time-zones/)を照合します。セッションの変更に失敗すると、以前のタイムゾーンが維持されます。 |
| ROLLBACK 後も行が残る | 変更後に DDL を実行しましたか。 | [DDL 前のコミット結果](/ja/dbms-v2/tables/transaction/transaction/#ddl90)を確認したうえで、再処理するかを決めます。 |
| 日付が 1 日ずれる | 入力元に `Z` または UTC からの時差が含まれていますか。 | 同じ時点を基準に、入力文字列、セッションのタイムゾーン、出力形式を比較します。 |

セーブポイント、カーソル、Append によって DDL が実行前に拒否された場合と、DDL が先行する変更を確定してから失敗した場合とでは結果が異なります。[エラーの発生箇所](/ja/dbms-v2/reference/error-codes/#sqlstate)と [DDL の反映状況](/ja/dbms-v2/tables/transaction/transaction/#ddl-outcome)を両方確認してください。

## 診断順序 {#diagnostic-steps}

1. 発生時刻、`ERR-XXXXX` のメッセージ全文、SQLSTATE、失敗した SQL またはコマンドを保管します。
2. サーバーと SDK のバージョン、エディション、接続先、データベース、所有者、テーブル、関係する接続オプションを記録します。外部共有用のコピーからパスワード、認証キー、機密の入力値を取り除いてください。
3. [エラー一覧](/ja/dbms-v2/reference/error-codes/)で番号とメッセージを一緒に照合します。
4. 以下の表で失敗した作業を探し、[トラブルシューティング](/ja/dbms-v2/troubleshooting/)の順に確認します。
5. 同じ条件で正常に動作するか確認します。書き込み中に接続が切れた場合は、反映済みの行を確認してから再投入する範囲を決めます。

| 症状 | 症状ごとに最初に行うこと |
|---|---|
| [サーバー、認証、接続](/ja/dbms-v2/troubleshooting/server-connection/) | 同じマシンからの接続とリモート接続の結果を分けて記録します。 |
| [入力、Append、ファイル](/ja/dbms-v2/troubleshooting/item/) | 元の行数、拒否された処理段階、成功した行を区別します。 |
| [クエリ、性能、メモリ](/ja/dbms-v2/troubleshooting/performance/) | 同じ入力で、検索時間と結果の受信時間を分けて測ります。 |
| [バックアップ・復旧](/ja/dbms-v2/troubleshooting/recovery-backup/) | イメージのパスと時点を確認し、その時点の元の行数と復元先の件数を照合します。 |
| [Cluster](/ja/dbms-v2/troubleshooting/cluster/) | 接続先の Broker と、実際に保存・複製を行うノードの状態を個別に確認します。 |

たとえば `SQLSTATE 21000` は、単一行サブクエリが複数の行を返した場合にも、時系列の候補が同順位の場合にも表示されます。製品のエラー番号が `ERR-02391` なら[同順位の候補と選択基準](/ja/dbms-v2/troubleshooting/tie-conflict/)を確認してください。分類コードが同じという理由だけで両方に同じ修正 SQL を使わないでください。
