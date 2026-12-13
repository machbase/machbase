"""Run from the directory containing the eight files produced by 03-formats.sql."""
import math


def check(name, values):
    normalized = [None if v is None or math.isnan(v) else v for v in values]
    if normalized != [10, None, 20, 0]:
        raise ValueError(f"{name}: {normalized}")
    valid = [v for v in normalized if v is not None]
    print(name, len(values), len(valid), f"{sum(valid):g}", sum(valid) / len(valid))


import pandas as pd
df = pd.read_csv('out.csv', sep=',', keep_default_na=False, na_values=['NULL'])
values = df['v'].tolist()
check("CSV", values)


import pandas as pd
df = pd.read_csv('out.tsv', sep='\t', keep_default_na=False, na_values=['NULL'])
values = df['v'].tolist()
check("TSV", values)


import json
with open('out.json', encoding='utf-8') as stream:
    rows = json.load(stream)
values = [row['v'] for row in rows]
check("JSON", values)


import json
with open('out.jsonl', encoding='utf-8') as stream:
    rows = [json.loads(line) for line in stream]
values = [row['v'] for row in rows]
check("JSONL", values)


import pyarrow.parquet as pq
table = pq.read_table('out.parquet')
values = table['v'].to_pylist()
check("PARQUET", values)


import numpy as np
rows = np.load('out.npy', allow_pickle=False)
values = rows['v'].tolist()
check("NPY", values)


import numpy as np
with np.load('out.npz', allow_pickle=False) as arrays:
    values = arrays['v'].tolist()
check("NPZ", values)


import h5py
with h5py.File('out.h5', 'r') as h5:
    values = h5['v'][:].tolist()
check("HDF5", values)
