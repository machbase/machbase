-- 비어 있는 실습 DB와 쓰기 가능한 새 출력 경로에서 실행합니다.
CREATE LOG TABLE V2_AXES (id INTEGER, a DOUBLE[4]);
INSERT INTO V2_AXES VALUES (1, [1, NULL, 3, 4]);
INSERT INTO V2_AXES VALUES (2, NULL);
INSERT INTO V2_AXES VALUES (3, [5]);
INSERT INTO V2_AXES VALUES (4, []);
EXEC TABLE_FLUSH(V2_AXES);

COPY (SELECT id, a FROM V2_AXES ORDER BY id)
TO FILE '/srv/export/axes.npy' FORMAT NPY;
COPY (SELECT id, a FROM V2_AXES ORDER BY id)
TO FILE '/srv/export/axes.npz' FORMAT NPZ;

SELECT id, a, ARRAY_LENGTH(a) AS len, a[0], a[1], a[3]
FROM READ('/srv/export/axes.npy', 'format=npy')
ORDER BY id;

SELECT id, x, y, w
FROM READ('/srv/export/axes.npy', 'format=npy',
          'project.id=id', 'project.x=a[0]', 'project.y=a[1]', 'project.w=a[3]',
          'type.x=DOUBLE', 'type.y=DOUBLE', 'type.w=DOUBLE')
ORDER BY id;

SELECT id, a, ARRAY_LENGTH(a) AS len, a[0], a[1], a[3]
FROM READ('/srv/export/axes.npz', 'format=npz', 'arrays_as_columns=true')
ORDER BY id;

SELECT COUNT(*) AS named_rows
FROM READ('/srv/export/axes.npz', 'format=npz',
          'arrays_as_columns=true', 'filename=true')
WHERE filename IS NOT NULL;

-- 위에서 만든 테이블만 삭제합니다. 출력 파일은 남습니다.
DROP TABLE V2_AXES;
