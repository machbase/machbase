---
type: dbms-v2
title: "SQL の組み立てと検証"
weight: 80
toc: true
original: /ja/dbms/reference/ai-agent-reference/sql-generation-rules/
description: "利用できる構文、入力上の制約、想定する行数を確認してから SQL を組み立てます。"
nextstep: reference/ai-agent-reference/sdk-api-selection-rules
---

{{< dbms_since >}}

AI に入力ファイルとテーブル定義を一緒に示すと、**実行できるか** と **正しい列に値が入るか** を分けて確認できます。

> Machbase 9.0 Standard に温度と湿度を保存します。
> テーブルは温度、湿度の順で、CSV は湿度 65、温度 23 の順です。
> どちらの列も DOUBLE です。データを書き込まずに検査する SQL と、列を正しく対応付ける方法を教えてください。

この例では 2 つの数値が同じ型なので、順序が入れ替わっても変換に成功する場合があります。検査成功のメッセージと、**温度 23、湿度 65** の値を確認します。[名前によるマッピング実習](/ja/dbms-v2/sql/syntax/validate/#mapping)で同じ状況を再現できます。

## 生成前の確認 {#before-generating-sql}

| 確認事項 | 回答への影響 |
|---|---|
| サーバーのバージョンとエディション | [利用できる機能](/ja/dbms-v2/reference/support-scope-constraints/)と以前のバージョンでの動作を区別します。 |
| データベース、所有者、テーブルの種類 | 同名の別のオブジェクトに実行しないよう、対象を確認します。 |
| 列定義と入力例 1～2 行 | `machsql` の `DESC` または SDK から取得したメタデータで、列名、型、既定値を照合します。 |
| 使用するツールと要求の形式 | `machsql` の組み込みコマンド、SQL 文、ドライバーのパラメーター指定コードを区別します。 |
| 期待する結果 | 期待する行数と代表値を決め、NULL と 0 を区別します。 |

[構文図](/ja/dbms-v2/sql/grammar/)で句の順序を確認し、[構文リファレンス](/ja/dbms-v2/sql/syntax/)で組み合わせの制約も確認します。関数を使う場合は[関数ごとの引数と戻り値の型](/ja/dbms-v2/sql/functions/)も参照します。

## 生成規則 {#sql-generation-rules}

- SQL キーワード、関数、ヒント、トランザクションの動作は [Machbase SQL リファレンス](/ja/dbms-v2/sql/)で確認します。
- 値はバインドできます。テーブル名や列名などの識別子にはスキーマで確認した名前を使います。
- 時間や距離の範囲では、境界値を含むかどうかを決めます。`DELETE` と `UPDATE` は先に同じ条件の SELECT で対象と件数を確認します。
- 表示順を決める場合は `ORDER BY` を明記します。同順位の行の順序も重要なら、その行を区別できるキーを追加します。
- 実習では作成、確認、片付けを分けます。本番オブジェクトと名前が重なる場合は対象を再確認します。

### ファイルの列が変わった場合 {#when-file-columns-change}

{{< dbms_since "v9.0.0" >}}

[マッピング例](/ja/dbms-v2/sql/syntax/validate/#mapping)の `ZZ_MAP` と修正済み CSV を準備したら、次の **2 つの方法のいずれか** で検査します。ファイルは DB サーバーから読み取れる必要があります。

**入力順が LABEL、ID で固定** されている場合は、対象列をその順に列挙します。

```sql
VALIDATE COPY ZZ_MAP(LABEL, ID)
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true');
```

**ヘッダー名で対応付ける** 場合は列の一覧を省略して `BY NAME` を使います。

```sql
VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true') BY NAME;
```

どちらの検査も 2 行が合格し、実際の挿入は 0 行です。対象列の明示的な一覧と `BY NAME` は 1 つの文に併用できません。ヘッダーが業務上正しい意味を表しているかも[入力ファイルの実際の値](/ja/dbms-v2/files/read/)で確認してください。

## 9.0 SQL の検証 {#9-0-sql-checks}

{{< dbms_since "v9.0.0" >}}

1. ドライバーからの SQL リクエストは 1 回につき 1 文を送ります。ファイルに複数の文がある場合、`machsql` はそれぞれを別のリクエストで送信します。
2. DML に続けて DDL を実行した場合は、[DDL 前のコミット結果](/ja/dbms-v2/tables/transaction/transaction/#ddl-outcome)を確認します。後続の文が失敗しても、先行する書き込みはすでに確定していることがあります。
3. TAG の `BASETIME` には `DATETIME` を使います。バインドする NULL の型が文脈から決まらない場合は、型を明示します。

エラーが発生したら、元の SQL、テーブル定義、エラー全文を[トラブルシューティング](/ja/dbms-v2/troubleshooting/)と [9.0 の互換性](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)に照らして確認してください。
