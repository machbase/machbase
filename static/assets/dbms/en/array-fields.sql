-- Use an empty practice database and a new writable output path.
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

-- Compare the extra column k in the second file.
CREATE LOG TABLE V2_AXES_EXTRA (id INTEGER, k INTEGER, a DOUBLE[4]);
INSERT INTO V2_AXES_EXTRA VALUES (5, 20, [3]);
EXEC TABLE_FLUSH(V2_AXES_EXTRA);

COPY (SELECT id, k, a FROM V2_AXES_EXTRA)
TO FILE '/srv/export/more.npy' FORMAT NPY;
COPY (SELECT id, k, a FROM V2_AXES_EXTRA)
TO FILE '/srv/export/more.npz' FORMAT NPZ;

SELECT id, k, a
FROM READ('/srv/export/axes.npy', '/srv/export/more.npy', 'format=npy')
ORDER BY id;
SELECT id, k, a
FROM READ('/srv/export/axes.npz', '/srv/export/more.npz',
          'format=npz', 'arrays_as_columns=true')
ORDER BY id;

-- Drop only the practice tables you created. The output files remain.
DROP TABLE V2_AXES_EXTRA;
DROP TABLE V2_AXES;
