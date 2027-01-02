---
type: dbms
title: "AI エージェント向けリファレンス"
weight: 100
toc: true
description: "業務で使う言葉を SQL、SDK、運用手順に対応づけ、回答を検証します。"
nextstep: reference/ai-agent-reference/guide-agent
aliases:
  - /dbms-9.0/reference/ai-agent-reference/
---

{{< dbms_since >}}

**AI エージェント用リファレンス**は、自然言語で表した作業を対応する製品文書に結び付ける案内です。用語の意味を絞るため、製品、バージョン、実行環境を特定し、回答が参照した例と実際の結果を照合します。

AI に Machbase の使い方を質問するときは、**実行した内容** と **期待した結果** の両方を伝えてください。たとえば「空のデータが消えた」という質問では、ファイルの読み取り、テーブルへの保存、アプリでの表示のどの段階で起きたかによって答えが異なります。

> Machbase 9.0 Standard で CSV の 3 行を新しい TRANSACTION テーブルに読み込みました。
> LABEL は 2 行が空欄で、残りの 1 行が abc です。
> COUNT(*) と COUNT(LABEL) はどちらも 3 です。空欄を欠損値として読み込むには何を変え、適用前にどう確認すればよいですか。

この例では長さ 0 の文字列も値なので、`COUNT(LABEL)` が 3 になることがあります。元ファイルで空欄が何を意味するかを確認し、[入力値と欠損値の処理](/ja/dbms/ingestion/quality/)、[CSV の原文と結果](/ja/dbms/files/read/formats/csv/#empty-load)、[ロードエラーの発生段階](/ja/dbms/files/read/troubleshooting/#load-errors)を順に照合します。

## 構成 {#contents}

この節では質問に合ったマニュアルを探し、回答の根拠を照合する方法を説明します。SQL 構文、SDK の対応条件、運用コマンドはリンク先の機能別ドキュメントで確認してください。

| 調べたいこと | 参照するページ |
|---|---|
| 質問にどのような情報を加えるとよいですか。 | [質問から検証済みの回答まで](/ja/dbms/reference/ai-agent-reference/guide-agent/) |
| ほかの人にどのページの URL を送ればよいですか。 | [作業別の参照先 URL](/ja/dbms/reference/ai-agent-reference/canonical-url-map/) |
| レポートの合計が 2 倍になるときは何から調べますか。 | [作業別の調べ方](/ja/dbms/reference/ai-agent-reference/task-map/) |
| サーバーで使える機能は自分のプログラムでも使えますか。 | [バージョン、エディション、SDK 別の対応判定](/ja/dbms/reference/ai-agent-reference/support-matrix/) |
| テーブルの種類によっては同じ文でも失敗しますか。 | [機能ごとの制約を調べる](/ja/dbms/reference/ai-agent-reference/constraints-index/) |
| 回答の数値や結論をどう検算しますか。 | [回答の根拠と検証方法](/ja/dbms/reference/ai-agent-reference/evidence-map/) |
| 「サンプリング」は平均の計算ですか、それとも元の点の選択ですか。 | [混同しやすい用語](/ja/dbms/reference/ai-agent-reference/terminology-disambiguation/) |
| AI が生成した SQL を実行する前に何を確認しますか。 | [実行する SQL の作成と検証](/ja/dbms/reference/ai-agent-reference/sql-generation-rules/) |
| 収集プログラムで失敗した行をどう見つけますか。 | [SDK と実行経路の選択](/ja/dbms/reference/ai-agent-reference/sdk-api-selection-rules/) |
| バックアップしたデータは実際に復元されましたか。 | [運用変更前のチェックリスト](/ja/dbms/reference/ai-agent-reference/operations-checklist/) |
| 同じエラー番号でも原因が異なることはありますか。 | [エラー別の診断手順](/ja/dbms/reference/ai-agent-reference/error-resolution-map/) |
| AI に 1 ページだけ渡すにはどうしますか。 | [llms.txt と個別の Markdown](/ja/dbms/reference/ai-agent-reference/llms-txt/) |
| 社内検索アプリには何を取り込むとよいですか。 | [全文とページ単位の索引](/ja/dbms/reference/ai-agent-reference/llms-full-txt-chunk-index/) |

## 機械可読の出力 {#machine-readable-outputs}

| 使用する資料 | 範囲と用途 |
|---|---|
| 公開統合版の `llms.txt` | 現在の言語の DBMS 目次から必要な項目を選択 |
| 公開統合版の `llms-full.txt` | 複数ページの本文を 1 ファイルで取得して比較 |
| 公開統合版の `llms-chunks.json` | ページごとのタイトル、HTML URL、Markdown URL を確認 |
| [検索データ](/ja/dbms/search.json) | キーワードに合うページのタイトル、パス、概要を確認 |

[言語別のファイルと URL](/ja/dbms/reference/ai-agent-reference/llms-txt/#url)で言語を選んでください。
統合マニュアルの索引と全文には 8.5 以降の機能の履歴が含まれます。
Machbase Neo と別途保存している DBMS 8.5 のマニュアルは製品メニューから開けます。

## 利用原則 {#principles}

1. 質問に関係するサーバーのバージョン、エディション、テーブルの種類、SDK を記載します。
2. サンプル行を 1、2 件と期待する結果を示し、関連する構文と対応条件も尋ねます。
3. 例で確認できたことと、自分の環境で追加の確認が必要なことを分けます。
4. 本番環境を変更する前に、対象、影響、復旧手順、完了を判断する結果を確認します。
5. 外部に共有するときは[公開統合版の該当ページ](/ja/dbms/reference/ai-agent-reference/canonical-url-map/)を確認して引用します。
