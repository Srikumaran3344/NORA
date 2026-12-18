import {mkdir,copyFile} from 'node:fs/promises';
// Explicit allowlist: owner notes, tests, source specification and logs stay private.
await mkdir(new URL('./dist/',import.meta.url),{recursive:true});
for(const file of ['index.html','styles.css','app.js','core.js','suggestions.js'])await copyFile(new URL(file,import.meta.url),new URL('./dist/'+file,import.meta.url));
console.log('Static prototype built in dist/ (5 public assets).');
