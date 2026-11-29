import {lazyModule} from '../../src/core/lazy-module.js';
const load = lazyModule(async()=>({count:1}));
lazyModule(()=>42);
lazyModule(async()=>1)(42);
load().then(v=>v.count.toUpperCase());
