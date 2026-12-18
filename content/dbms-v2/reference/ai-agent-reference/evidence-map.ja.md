---
type: dbms-v2
title: "回答の根拠と検証方法"
weight: 60
toc: true
original: /ja/dbms/reference/ai-agent-reference/evidence-map/
description: "インストール手順、機能の対応範囲、実際の実行結果のそれぞれに適した根拠を選びます。"
nextstep: reference/ai-agent-reference/guide-agent
---

{{< dbms_since >}}

「CSV を 3 行読み込んだのに `COUNT(label)` が 1 です。2 行のロードに失敗したのでしょうか。」

まず入力した行数と値のある行数を比較します。[COUNT の規則](/ja/dbms-v2/sql/functions/count/)では、`COUNT(*)` はすべての行を数え、`COUNT(label)` は LABEL が SQL NULL でない行を数えます。同じ 3 行でもファイルの読み方によって結果が変わります。

## 同じファイルで回答を検算する {#verify-an-answer-with-the-same-file}

{{< dbms_since "v9.0.0" >}}

[CSV 空欄の実習](/ja/dbms-v2/files/read/formats/csv/#empty-load)の元ファイルには、カンマの後ろが空の行、引用符で囲んだ空欄のある行、`abc` が入った行が 1 行ずつあります。9.0 Standard で新しく作成した TRANSACTION テーブルに保存する 2 通りの方法を比較してください。

| LABEL の処理 | `COUNT(*)` | `COUNT(label)` | 解釈 |
|---|---:|---:|---|
| 空の 2 フィールドを長さ 0 の文字列として保持 | 3 | 3 | どちらのフィールドにも値がある |
| `null_values=""` と `allow_quoted_nulls=true` で欠損値に変換 | 3 | 1 | 両方が SQL NULL で、行自体は残る |

対象が LOG なら結果が変わります。同じ実習の `VALIDATE INSERT` で上記の元ファイルを検査すると、2 行に `EMPTY_UNSUPPORTED` が発生します。合格した 1 行も **検査しただけ** なので、保存された行数は 0 です。[テーブルの種類ごとの保存条件](/ja/dbms-v2/tables/transaction/table-structure-schema/#empty-values)も確認してください。

ここまでで回答の根拠がわかります。`COUNT(*)=3` かつ `COUNT(label)=1` なら、LABEL が NULL の行が 2 行あるという意味です。入力オプションが原因かどうかは、実行した SQL と元ファイルを確認してから判断します。

## 何を根拠に回答しますか。 {#what-evidence-supports-the-answer}

| 主張の種類 | 優先する根拠 | 自分の環境でさらに照合する値 |
|---|---|---|
| SQL 構文、関数、型 | [SQL リファレンス](/ja/dbms-v2/sql/) | 実際の列の型、入力値、戻り値 |
| エディション、テーブル、SDK の対応状況 | [対応範囲と制約](/ja/dbms-v2/reference/support-scope-constraints/)と [SDK 対応表](/ja/dbms-v2/connect/sdk-support-scope/) | サーバーとアプリが実際に使用するバージョン |
| 設定キーと既定値 | [設定リファレンス](/ja/dbms-v2/reference/configuration/) | 配布パッケージの設定ファイルと現在の適用値 |
| システム状態の列 | [システムカタログ](/ja/dbms-v2/reference/system-catalog/) | 照会時刻、ノード、セッションと該当列の単位 |
| コマンドラインオプション | [コマンドラインツール](/ja/dbms-v2/reference/command-line-tools/) | 実行したプログラムのパスと `--help` |
| エラーの意味と対処 | [エラーコード](/ja/dbms-v2/reference/error-codes/)と[トラブルシューティング](/ja/dbms-v2/troubleshooting/) | エラー全文、発生した文、処理段階 |
| 運用手順 | [運用と復旧](/ja/dbms-v2/operations/admin/) | 作業前後の状態と復元の検証結果 |

## 検証規則 {#verification-rules}

- **ドキュメントに記載された内容** には、バージョン、エディション、適用条件を添えます。
- **実行結果** には、入力元、対象テーブル、実行した SQL、結果を記録します。小さなサンプルで得た数値を一般的な結果や性能保証に広げないでください。
- **追加で確認する点** には、不足している情報と次に見る値を示します。たとえば、番号しかわからない場合は、まず実際のエラー全文を求めます。
- **外部への引用** には適用条件を確認できる[公開統合版の URL](/ja/dbms-v2/reference/ai-agent-reference/canonical-url-map/) を使います。
