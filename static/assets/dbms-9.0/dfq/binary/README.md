# Machbase 9.0 Standard Edition · READ BINARY

## 실행 순서

1. DB 서버의 비어 있는 `/srv/dfq/binary`에 ZIP을 풉니다. 다른 경로를 사용하면
   각 SQL의 경로를 바꾸고 Python에는 `--root`로 서버 경로를 지정합니다.
   DB 서버 프로세스에 파일 읽기 권한, DB 사용자에 해당 디렉터리의 READ 권한이 필요합니다.
2. `01-mcap-binary.sql`부터 `04-formats.sql`까지 machsql에서 실행합니다.
   `frame.mcap`의 첫 메시지 필드는 4바이트짜리 시험값입니다. `robot.mcap`에는
   320×240 JPEG와 PNG 시험 이미지가 각각 첨부 파일과 카메라 메시지로 들어 있습니다.
   큰 BINARY는 화면에 16진수로 표시됩니다. 원본은 `samples/front.jpg`, `samples/rear.png`입니다.
3. Python 3.10 이상과 Machbase 9.0용 Python SDK를 사용합니다. 클라이언트가 별도 장비라면
   ZIP을 그 장비에도 풉니다. 압축을 푼 디렉터리에서 다음을 실행합니다.

```bash
python3 -m pip install -r requirements.txt
python3 extract_images.py attachment --name front.jpg
python3 extract_images.py topic --limit 0
python3 verify_binary.py --images images
```

접속 기본값은 `--host 127.0.0.1 --port 5656 --user SYS`입니다. 각 명령에 필요한 옵션을
추가하고 비밀번호는 프롬프트에 입력합니다. 다른 MCAP에는 `--file`로 서버의 절대 경로를,
`--topic`으로 CompressedImage 토픽을 지정합니다. 첨부 이름이 중복되면 `--log-time`으로
기록 시각(나노초)을 지정합니다. `--limit 0`은 전체, 기본값 1은 한 장입니다.
기존 파일을 보호하므로 다시 실행할 때는 `--out`으로 새 디렉터리를 지정하고
검증기의 `--images`에도 같은 디렉터리를 전달합니다.

`images/attachment-0001.jpg`와 `images/topic-0001.jpg`는 각각 10,016바이트,
`images/topic-0002.png`는 2,672바이트입니다. 검증기는 파일과 DB 결과를 바이트 단위로 비교합니다.
`--images` 없이 실행하면 DB와 샘플만 비교합니다. LeRobot 예제는 steps만 포함합니다.

4. `05-insert.sql`은 선택 실습입니다. 테이블을 만들고 삭제할 수 있는 실습 DB에서
   `DOC_CAMERA`라는 테이블이 없는지 먼저 확인합니다. 생성이 실패하면 즉시 중단합니다.
   저장 결과는 2행, 최소 2,672바이트, 최대 10,016바이트입니다.
5. `06-errors.sql`은 Parquet LIST 전체 변환과 숫자 배열 상한 초과를 재현합니다.
   정상 실습과 분리해 한 문장씩 실행합니다.

## Quick check

Extract the ZIP into an empty `/srv/dfq/binary` on the DB server and on the client if separate.
Run SQL 01–04 and the commands above in the extracted directory. Set `--host`, `--port`,
`--user` and `--root` as needed. The client writes three files into a new `images` directory.
Use SQL 05 only in a lab database where `DOC_CAMERA` is unused. It creates and drops the table.
Run each SQL 06 statement separately to observe the two expected errors.

## 実行手順

DB サーバーの空の `/srv/dfq/binary` に展開し、別の端末で Python を実行する場合は
そちらにも展開します。SQL 01〜04 と上記コマンドを実行します。必要に応じて
`--host`、`--port`、`--user`、`--root` を指定します。端末の新しい `images` に3ファイルを保存します。
SQL 05 は `DOC_CAMERA` が未使用の実習 DB だけで実行します。テーブルの作成と削除を行います。
SQL 06 はエラーを確認するために1文ずつ実行します。
