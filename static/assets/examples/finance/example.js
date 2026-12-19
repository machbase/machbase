const values = [100, 104, 98, 102, 103, 108, 101, 104, 104, 99, 100, 103];
const matches = values.filter(v => v >= 105);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
