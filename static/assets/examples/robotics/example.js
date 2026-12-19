const values = [0, 30, 60, 20, 0, 30, 85, 20];
const matches = values.filter(v => v >= 70);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
