import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {localImageUrl, officialRegionImageUrl, regionImageUrl} from '../src/world/image-assets.js';
import {officialRegionArt,officialLocationArt} from '../src/world/official-site-assets.js';
const root = new URL('../',import.meta.url);
const source = JSON.parse(fs.readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
const assets = JSON.parse(fs.readFileSync(new URL('../worldpack/image-assets.json',import.meta.url),'utf8'));

test('authored image references are indexed from JSON, not synthesized',()=>{
  assert.equal(assets.format,'jianghu-image-assets-v1');
  assert.equal(Object.keys(assets.regions).length,48);
  assert.equal(Object.keys(assets.locations).length,346);
  for(const [name,asset] of Object.entries(assets.regions)){
    assert.equal(asset.sourcePath,source.regions[name].images.map.imageUrl);
    assert.notEqual(source.regions[name].initialKnown,false);
  }
  for(const [name,asset] of Object.entries(assets.locations)){
    assert.equal(asset.sourcePath,source.locations[name].images.establishingShot.imageUrl);
    assert.notEqual(source.locations[name].initialKnown,false);
  }
});

test('undiscovered location art is not published in runtime manifest',()=>{
  const hidden = Object.entries(source.locations).filter(([,o])=>o.initialKnown===false);
  assert.equal(hidden.length,8);
  for(const [name] of hidden)assert.ok(!Object.hasOwn(assets.locations,name));
});

test('map image URL resolves only local bundled asset paths',()=>{
  assert.equal(localImageUrl({sourcePath:'uploads/70917802/aaa.png'}),null);
  assert.equal(localImageUrl({localPath:'images/regions/../../hidden.png'}),null);
  assert.equal(localImageUrl({localPath:'https://evil.test/a.webp'}),null);
  const url=localImageUrl({localPath:'images/regions/72920879-63bb-40c9-bec2-e2de7f1bd70b.webp'});
  assert.ok(url.endsWith('/worldpack/images/regions/72920879-63bb-40c9-bec2-e2de7f1bd70b.webp'));
});


test('verified original site artwork URLs are generated only for public names',()=>{
  assert.equal(officialRegionArt('Central Plains',assets),'https://thesealedheavens.pages.dev/img/rgn/central-plains.webp');
  assert.equal(officialRegionArt('Azure Pinnacle Range',assets),'https://thesealedheavens.pages.dev/img/rgn/azure-pinnacle-range.webp');
  assert.equal(officialLocationArt('Jade River Crossing',assets),'https://thesealedheavens.pages.dev/img/loc/jade-river-crossing.webp');
  assert.equal(officialRegionArt('Some Unknown Realm',assets),null);
  assert.equal(officialLocationArt('Some Unknown Secret',assets),null);
  for(const [name,item] of Object.entries(source.locations)){
    if(item.initialKnown===false)assert.equal(officialLocationArt(name,assets),null);
  }
});

const codex = JSON.parse(fs.readFileSync(new URL('../worldpack/codex-region-urls.json',import.meta.url),'utf8'));
test('CODEX-01 48 site-authored region image URLs are matched exactly to all 3 realm rosters',()=>{
  assert.equal(Object.keys(codex.regions).length,48);
  assert.equal(codex.sourcePage,'https://thesealedheavens.pages.dev/#/map');
  for(const [name,region] of Object.entries(source.regions)){
    const url=codex.regions[name];
    assert.ok(url,`${region.realm}: ${name}`);
    assert.equal(officialRegionImageUrl({siteUrl:url}),url);
    assert.equal(assets.regions[name].siteUrl,url);
  }
  assert.equal(Object.keys(codex.regions).filter(n=>source.regions[n].realm==='Mortal Realm').length,16);
  assert.equal(Object.keys(codex.regions).filter(n=>source.regions[n].realm==='Earth Realm').length,16);
  assert.equal(Object.keys(codex.regions).filter(n=>source.regions[n].realm==='Heaven Realm').length,16);
});
test('CODEX-02 official map imagery is origin-restricted, and local optimized files are preferred',()=>{
  for(const value of [
    'https://evil.example/img/rgn/central-plains.webp',
    'http://thesealedheavens.pages.dev/img/rgn/central-plains.webp',
    'https://thesealedheavens.pages.dev/uploads/private.png',
    'https://thesealedheavens.pages.dev/img/rgn/central-plains.webp?track=yes',
    'https://thesealedheavens.pages.dev/img/rgn/../../private.webp',
    'data:image/webp;base64,abc',
  ]) assert.equal(officialRegionImageUrl({siteUrl:value}),null,value);
  const region=assets.regions['Central Plains'];
  assert.equal(regionImageUrl(region),region.siteUrl);
  const preferred=regionImageUrl({...region,localPath:'images/regions/72920879-63bb-40c9-bec2-e2de7f1bd70b.webp'});
  assert.ok(preferred.includes('/worldpack/images/regions/'));
});
