---
type: dbms
title: "共有領域 · INTERNAL STAGE"
weight: 5
toc: true
description: "USER1 のファイル 2 件を USER2 が 1 ページずつ確認します。"
nextstep: stage/manage
---

{{< dbms_since "v9.0.0" >}} Standard Edition

別の PC との転送は [SYS と ALICE の例](/ja/dbms/stage/transfer/#share)を参照してください。

## 1. USER1 が共有領域を作る {#create}

[個人フォルダーの実習](/ja/dbms/stage/personal/)を終えた USER1 と既存の USER2 を使います。`SHOW STAGES` で USER1 所有の REPORTS がないことを確認します。

[12-share.sql](/assets/dbms/stage/12-share.sql)

```sql
CREATE STAGE REPORTS;
ALTER STAGE REPORTS COPY FILE '@~/archive/part-01.csv' TO 'part-01.csv';
COPY (SELECT CAST(43 AS LONG) AS ID) TO FILE '@REPORTS/part-02.csv' FORMAT CSV;
GRANT READ ON STAGE REPORTS TO USER2;
```

`LOCATION` を省略するとサーバーが保存先を管理し、既定は `READ WRITE` です。個人ファイルの変更は共有コピーには反映されません。

## 2. USER2 がファイルと次のページを確認する {#read}

[13-shared-read.sql](/assets/dbms/stage/13-shared-read.sql)

```sql
SHOW STAGES;
DESC STAGE USER1.REPORTS;
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@USER1.REPORTS/' ORDER BY RELATIVE_PATH;
SELECT ID FROM READ('@USER1.REPORTS/part-01.csv', 'header=true');

SELECT RELATIVE_PATH, SIZE_BYTES, LAST_MODIFIED, VERSION
FROM '@USER1.REPORTS/'
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'part-%'
  AND RELATIVE_PATH > 'part-01.csv'
ORDER BY RELATIVE_PATH LIMIT 1;

SELECT COUNT(*) AS FILE_COUNT, SUM(SIZE_BYTES) AS TOTAL_BYTES
FROM '@USER1.REPORTS/' WHERE ENTRY_TYPE = 'FILE';
```

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| part-01.csv | FILE | 8 |
| part-02.csv | FILE | 8 |

最初の ID は 42 です。前ページの末尾を `>` で除くと `part-02.csv` が残ります。合計 2 件、16 バイトです。USER2 は読み取り専用です。

## 3. USER1 で取り込み前に検証する（任意） {#load}

書き込み可能でテーブル作成権限があり STAGE_DEMO がない DB で実行します。最初は 0 行、取り込み後の ID は 42 です。

```sql
CREATE TRANSACTION TABLE STAGE_DEMO (ID LONG PRIMARY KEY);
VALIDATE COPY STAGE_DEMO FROM FILE '@REPORTS/part-01.csv' FORMAT CSV WITH ('header=true') BY NAME;
SELECT COUNT(*) FROM STAGE_DEMO;
COPY STAGE_DEMO FROM FILE '@REPORTS/part-01.csv' FORMAT CSV WITH ('header=true') BY NAME;
SELECT ID FROM STAGE_DEMO;
```

[個人フォルダー全体のコピー](/ja/dbms/stage/directory-actions/#personal-tree)も試す場合は片付けの前に実行します。

## 4. USER1 が権限を取り消して片付ける {#cleanup}

```sql
ALTER STAGE REPORTS SET READ ONLY;
REVOKE READ ON STAGE REPORTS FROM USER2;
ALTER STAGE REPORTS SET READ WRITE;
```

USER2 の再照会は `ACCESS_DENIED` になります。モードを戻しても取り消した権限は復活しません。

> **削除に注意**　実習で作成したファイルだけを対象にします。ROLLBACK では復元できません。

```sql
ALTER STAGE REPORTS DROP FILE 'part-01.csv';
ALTER STAGE REPORTS DROP FILE 'part-02.csv';
DROP STAGE REPORTS;
ALTER STAGE @~ DROP FILE 'archive/part-01.csv';
ALTER STAGE @~ DROP DIRECTORY 'archive';
-- DROP TABLE STAGE_DEMO;
```

最後の行は手順 3 で作成したテーブルだけに使用します。通常の DROP は空の Internal が対象です。`DROP STAGE REPORTS CASCADE` は**すべてのファイルとフォルダーも削除**します。
