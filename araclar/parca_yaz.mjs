import fs from 'fs'; import { parcala2, parcaMetni } from '../src/parcalar.js';
const K = JSON.parse(fs.readFileSync(new URL('../web/kitaplik/kitaplik.json', import.meta.url))); console.log(JSON.stringify(parcala2(K).map(p => parcaMetni(K, p))));
