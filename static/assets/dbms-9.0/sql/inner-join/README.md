# Machbase 9.0 Standard Edition · INNER JOIN

## 한국어

실습 전용 DB에서 P169U_H, P169U_S, P169U_A가 없는지 확인합니다. CREATE에 실패하면 중단하고
기존 테이블에 INSERT나 DROP을 실행하지 마세요. 각 문장을 순서대로 한 번씩 실행합니다.

1. 01로 테이블 3개를 만들고 각 테이블에 1행씩 입력합니다.
2. 02와 03에서 앞서 조인한 테이블을 참조합니다. 04는 02와 같은 조건을 쉼표 방식으로 작성한 예제입니다.
3. 05는 H에 두 행을 추가합니다. 앞선 조회의 입력이 달라지므로 02~04를 모두 마친 뒤 실행합니다.
4. 06은 실습에서 만든 테이블 3개와 데이터를 삭제합니다.

## English

In a lab database, check that P169U_H, P169U_S and P169U_A are unused. Stop on CREATE errors.
Never insert into or drop existing tables. Run each statement once in order.
Script 01 creates and populates three tables. Run 02–04 before 05, which adds two rows to H.
Compare 02 and 04 for equivalent inner joins. Script 06 drops the three lab tables and their data.

## 日本語

実習用 DB で P169U_H、P169U_S、P169U_A が未使用か確認します。CREATE に失敗した場合は
中断し、既存テーブルに対して INSERT や DROP を実行しないでください。各文を順に1回ずつ実行します。
01 で3テーブルを作成し、各1行を登録します。02 と 04 の結果は同じです。05 は H に2行を追加するので、
02〜04 の後に実行します。06 は実習テーブルとそのデータを削除します。

## SQL

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-multiple-join.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 03-composite.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 04-compatibility.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 05-self-join.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 06-cleanup.sql
```

| Script | Expected result (expected.json) |
|---|---|
| 02 | ID = 1 |
| 03 | ID = 1, S_KEY = 10, A_KEY = 9 |
| 04 | ID = 1 |
| 05 | 7 rows, including both endpoints of each interval |
