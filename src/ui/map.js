import {loadGeography,routeWithinLocation,closestPlottedLocations} from '../world/geography.js';
import {loadAtlasAssets,localImageUrl,regionImageUrl} from '../world/image-assets.js';
import {officialRegionArt,officialLocationArt} from '../world/official-site-assets.js';
import {planAtlasLine} from '../world/route-planner.js';
import {planTransitJourney} from '../world/travel.js';
import {ATLAS_SIZE,REALM_ORDER,realmAtlas,atlasMarkers,wrapRegionLabel,clampAtlasTransform,zoomAt} from '../world/map-layout.js';

const NS='http://www.w3.org/2000/svg';
/** @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {string} [cls] @param {string} [text] @returns {HTMLElementTagNameMap[K]} */
const dom=(tag,cls='',text='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
/** @template {keyof SVGElementTagNameMap} K @param {K} tag @param {Record<string,string|number>} [props] @returns {SVGElementTagNameMap[K]} */
const svg=(tag,props={})=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(props))e.setAttribute(k,String(v));return e;};
/** @template {SVGElement} T @param {T} name @param {string} value @returns {T} */
const S=(name,value)=>{const el=svg('title');el.textContent=value;name.append(el);return name;};
const WORLD_STYLE={
  'Mortal Realm':{base:'#142b2b',high:'#46725e',low:'#10263a',accent:'#d6bf83',water:'#5b9a9b'},
  'Earth Realm':{base:'#262c30',high:'#857865',low:'#1b2331',accent:'#e0c5a0',water:'#5e8994'},
  'Heaven Realm':{base:'#343542',high:'#a09b8b',low:'#28384c',accent:'#e4dabb',water:'#a5b7c1'},
};
/** @param {string} str */
const hash=str=>[...String(str)].reduce((a,ch)=>Math.imul(31,a)+ch.charCodeAt(0)|0,2166136261)>>>0;
/** @param {KeyboardEvent} event */
const preventSelect = (event)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();return true;}return false;};

/** Authored region map art is shown when an original, optimized image is installed.
 * Deterministic terrain remains a lightweight fallback for absent/unavailable assets. */
/** @param {SVGGElement} layer @param {import('../world/map-layout.js').AtlasRegion[]} regions @param {string} realm @param {import('../world/image-assets.js').AtlasAssets|null} assetManifest */
function renderBackground(layer,regions,realm,assetManifest,remoteArt=false){
  layer.replaceChildren(); // Repaints must not accumulate SVG terrain nodes in memory.
  const c=WORLD_STYLE[/** @type {keyof typeof WORLD_STYLE} */(realm)]||WORLD_STYLE['Mortal Realm'];
  const defs=svg('defs');
  const grad=svg('linearGradient',{id:'jh-atlas-ground',x1:'0%',y1:'0%',x2:'100%',y2:'100%'});
  for(const [offset,color] of [['0%',c.high],['48%',c.base],['100%',c.low]])grad.append(svg('stop',{offset,'stop-color':color}));
  defs.append(grad);
  const sea=svg('linearGradient',{id:'jh-atlas-river',x1:'0%',y1:'0%',x2:'100%',y2:'100%'});
  sea.append(svg('stop',{offset:'0%','stop-color':c.water,'stop-opacity':'.12'}),svg('stop',{offset:'50%','stop-color':c.water,'stop-opacity':'.62'}),svg('stop',{offset:'100%','stop-color':c.water,'stop-opacity':'.12'}));
  defs.append(sea);layer.append(defs);
  layer.append(svg('rect',{x:0,y:0,width:ATLAS_SIZE,height:ATLAS_SIZE,fill:'url(#jh-atlas-ground)'}));
  for(const region of regions){
    const col=region.point.column,row=region.point.row,x=col*240,y=row*240;
    const n=hash(region.id),j=(n%90)-45;
    layer.append(svg('path',{d:`M ${x} ${y+30+(n%45)} Q ${x+90} ${y-15} ${x+240} ${y+45+(n%35)} L ${x+240} ${y+240} L ${x} ${y+240} Z`,fill:(n&1)?c.high:c.low,opacity:realm==='Heaven Realm'?.22:.28}));
    layer.append(svg('path',{d:`M ${x-25} ${y+120+j/3} C ${x+100} ${y+55} ${x+105} ${y+210} ${x+265} ${y+108-j/4}`,fill:'none',stroke:c.water,'stroke-width':realm==='Heaven Realm'?16:11,opacity:'.25'}));
    // The source screenshot uses a painted atlas; abstract ridges keep this bundled
    // extension offline, small and readable without claiming fabricated geography.
    for(let i=0;i<8;i++){
      const bx=x+22+((n>>>((i%4)*7))%190),by=y+24+((n^(i*7919))%180);
      const size=10+((n+i*23)%20);
      layer.append(svg('path',{d:`M ${bx-size} ${by+size/2} L ${bx} ${by-size} L ${bx+size} ${by+size/2} Z`,fill:c.accent,opacity:realm==='Heaven Realm'?.085:.07}));
    }
  }
  // Place each authored original image in its 4×4 realm tile. Tiles are
  // raster *displayed* at 240 atlas units, not resized on disk by the optimizer.
  for(const region of regions){
    const entry=assetManifest?.regions?.[region.id];
    const href=remoteArt ? regionImageUrl(entry) : null;
    if(!href)continue;
    const x=region.point.column*240,y=region.point.row*240;
    const tile=svg('image',{x,y,width:240,height:240,'preserveAspectRatio':'xMidYMid slice',href,
                            class:'jh-atlas-authored-art','pointer-events':'none'});
    layer.append(tile);
  }
  for(let n=0;n<=4;n++){
    layer.append(svg('path',{d:`M ${n*240} 0 V ${ATLAS_SIZE} M 0 ${n*240} H ${ATLAS_SIZE}`,stroke:c.accent,'stroke-width':1.2,opacity:'.19',fill:'none'}));
  }
  layer.append(svg('rect',{x:1,y:1,width:ATLAS_SIZE-2,height:ATLAS_SIZE-2,stroke:c.accent,'stroke-width':2,opacity:'.4',fill:'none'}));
}

/** @typedef {{actors?:{pc_001?:{locationId?:string,areaId?:string}}}|null} MapState */
/** @param {HTMLElement} host @param {{getState?:()=>MapState,onMove?:(area:string)=>Promise<unknown>}} [options] */
export function mountWorldMap(host,{getState=()=>null,onMove=async()=>{}}={}){
  /** @type {import('../world/geography.js').PublicGeography|null} */ let geo=null;
  /** @type {import('../world/map-layout.js').Atlas|null} */ let atlas=null;
  /** @type {import('../world/image-assets.js').AtlasAssets|null} */ let assetManifest=null;
  let realm='Mortal Realm',regionId='',locationId='';
  /** @type {Promise<void>|null} */ let opening=null;
  let artRequest=0,lastPlayerLocation='',lastPlayerArea='';
  let zoom=1,tx=0,ty=0,expanded=false,dragged=false,suppressClick=false,activeFilter='all';
  /** @type {string|null} */ let paintedTerrainRealm=null;
  /** @type {string|null} */ let paintedDirectoryRealm=null; // Immutable atlas layers are reused across zoom/filter/selection renders.
  let roadFromId='',roadToId='',remoteArt=false;
  /** @type {Map<number,{x:number,y:number}>} */ const touches=new Map();let pinchDistance=0;
  const root=dom('section','jh-map');root.setAttribute('aria-label','Sealed Heavens atlas');
  const realmTabs=dom('div','jh-atlas-tabs');realmTabs.setAttribute('role','tablist');realmTabs.setAttribute('aria-label','Three realms');
  const tabButtons=new Map();
  for(const [label,short,emoji] of [['Mortal Realm','MORTAL','◉'],['Earth Realm','EARTH','◉'],['Heaven Realm','HEAVEN','◉']]){
    const btn=dom('button',`jh-atlas-tab jh-atlas-tab-${short.toLowerCase()}`,`${emoji}  ${short}`);
    btn.type='button';btn.setAttribute('role','tab');btn.setAttribute('aria-label',`${label}, 16 regions`);btn.dataset.realm=label;
    realmTabs.append(btn);tabButtons.set(label,btn);
  }
  const filters=dom('div','jh-atlas-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Location type filter');
  const filterButtons=new Map();
  for(const [name,label] of [['all','ALL'],['settlements','SETTLEMENTS / SITES'],['wilds','WILDS'],['cast','HAS CAST']]){
    const btn=dom('button','jh-atlas-filter',label);btn.type='button';btn.dataset.filter=name;
    filters.append(btn);filterButtons.set(name,btn);
  }
  const toolbar=dom('div','jh-atlas-toolbar');
  const realms=dom('select','jh-atlas-realm');realms.setAttribute('aria-label','Select realm');
  for(const title of REALM_ORDER){const option=dom('option','',title);option.value=title;realms.append(option);}
  const search=dom('input','jh-atlas-search');search.type='search';search.placeholder='Find or jump to a place…';search.setAttribute('aria-label','Search known locations');
  const full=dom('button','jh-atlas-expand','⤢');full.type='button';full.setAttribute('aria-label','Expand atlas');
  toolbar.append(search,full);realms.hidden=true;root.append(realms);
  const artToggle=dom('label','jh-atlas-art-toggle');
  const artCheck=dom('input');artCheck.type='checkbox';artCheck.checked=false;
  artToggle.append(artCheck,dom('span','','Original map artwork (optional)'));toolbar.append(artToggle);
  const home=dom('button','jh-atlas-home');
  home.type='button';home.hidden=true;
  const homeLabel=dom('span','jh-atlas-home-place');
  home.append(dom('span','jh-atlas-beacon'),homeLabel,dom('span','jh-atlas-center','Recenter'));
  home.addEventListener('click',()=>{
    const id=getState()?.actors?.pc_001?.locationId;
    if(!id||!geo?.locations?.[id]?.known)return;
    search.value='';activeFilter='all';followPlayer();activateLocation(id);
  });
  const destination=dom('div','jh-atlas-destination');
  destination.setAttribute('role','status');
  const title=dom('div','jh-atlas-title');title.textContent='Mortal Realm';
  const canvas=dom('div','jh-atlas-canvas');
  const compass=dom('span','jh-atlas-compass','北');compass.setAttribute('aria-label','North');canvas.append(compass);
  const image=svg('svg',{viewBox:`0 0 ${ATLAS_SIZE} ${ATLAS_SIZE}`,role:'img','aria-label':'16-region world atlas with authored locations'});
  const background=svg('g',{class:'jh-atlas-terrain'}),viewport=svg('g'),mapMarkers=svg('g');
  viewport.append(background,mapMarkers);image.append(viewport);canvas.append(image);
  const roadStatus=dom('div','jh-atlas-road-status');roadStatus.setAttribute('aria-live','polite');
  const foot=dom('div','jh-atlas-foot');
  const zoomBar=dom('div','jh-atlas-zoom');
  const minus=dom('button','','−');minus.type='button';minus.setAttribute('aria-label','Zoom out');
  const zoomLabel=dom('output','jh-atlas-zoom-text','100%');
  const plus=dom('button','','+');plus.type='button';plus.setAttribute('aria-label','Zoom in');
  const fit=dom('button','','Fit');fit.type='button';fit.setAttribute('aria-label','Fit entire realm');
  zoomBar.append(minus,zoomLabel,plus,fit);
  const panControls=dom('div','jh-atlas-pan');
  for(const [symbol,direction,dx,dy] of /** @type {[string,string,number,number][]} */ ([['↑','Pan north',0,1],['←','Pan west',1,0],['↓','Pan south',0,-1],['→','Pan east',-1,0]])){
    const button=dom('button','',symbol);button.type='button';button.setAttribute('aria-label',direction);
    button.addEventListener('click',()=>{tx+=dx*ATLAS_SIZE*.14;ty+=dy*ATLAS_SIZE*.14;applyView();});
    panControls.append(button);
  }
  const mode=dom('div','jh-atlas-mode');mode.textContent='☞ Pan / select';
  foot.append(zoomBar,panControls,mode);
  const notice=dom('p','jh-atlas-note','Source geography · select a location to inspect its canon. Map proximity does not prove a travel route.');
  const directory=dom('details','jh-atlas-directory');const directoryHeading=dom('summary','','Location directory');
  const directoryItems=dom('div','jh-atlas-directory-cards');directory.append(directoryHeading,directoryItems);
  const details=dom('div','jh-map-details');
  const credits=dom('p','jh-atlas-credits');const codex=dom('a','','Explore the original Codex of the Jianghu');codex.href='https://thesealedheavens.pages.dev/#/map';codex.target='_blank';codex.rel='noopener noreferrer';credits.append(codex);
  root.append(home,realmTabs,filters,toolbar,title,destination,canvas,foot,roadStatus,notice,directory,details,credits);host.append(root);

  function applyView(){
    ({zoom,tx,ty}=clampAtlasTransform(zoom,tx,ty));
    viewport.setAttribute('transform',`translate(${tx} ${ty}) scale(${zoom})`);
    zoomLabel.textContent=`${Math.round(zoom*100)}%`;
  }
  function resetView(){zoom=1;tx=0;ty=0;applyView();}
  /** @param {{x:number,y:number}} point */
  function centerAt(point,z=Math.max(zoom,2.1)){
    zoom=Math.max(1,Math.min(7,z));tx=ATLAS_SIZE/2-point.x*zoom;ty=ATLAS_SIZE/2-point.y*zoom;applyView();
  }
  const selected=()=>geo?.locations?.[locationId]??null;
  /** @param {string} id */
  function activateRegion(id,focus=true){
    const r=geo?.regions?.[id];if(!r||!r.known||r.realm!==realm)return;
    regionId=id;locationId='';const entry=atlas?.regions.find(a=>a.id===id);if(focus&&entry)centerAt(entry.point,2.1);paint();
  }
  /** @param {string} id */
  function activateLocation(id,focus=true){
    const loc=geo?.locations?.[id];if(!loc||!loc.known||loc.realm!==realm)return;
    locationId=id;regionId=loc.region;
    if(focus){const entry=atlas?.locations.find(l=>l.id===id);if(entry)centerAt(entry.point,4.1);}
    paint();
  }
  function followPlayer(){
    const id=getState()?.actors?.pc_001?.locationId;
    const loc=id?geo?.locations?.[id]:null;if(!loc?.known||!geo)return;
    if(realm!==loc.realm){realm=loc.realm;realms.value=realm;atlas=realmAtlas(geo,realm);resetView();}
    locationId=loc.id;regionId=loc.region;
  }
  /** @param {string} kind @param {string} id */
  function setRoadEndpoint(kind,id){
    const loc=geo?.locations?.[id];if(!loc?.known)return;
    if(kind==='start'){roadFromId=id;roadToId='';}
    else roadToId=id;
    paint();
  }
  /** @param {SVGGElement} lineLayer */
  function renderRoad(lineLayer){
    roadStatus.replaceChildren();
    if(!geo||!roadFromId){roadStatus.textContent='Journey sketch: select a known place and choose Start road.';return;}
    const start=geo.locations[roadFromId];
    roadStatus.append(dom('span','',`Origin: ${start?.name||'Unknown'}`));
    if(!roadToId){roadStatus.append(dom('span','jh-muted','Select a destination. No travel is performed.'));return;}
    const goal=geo.locations[roadToId];
    const planned=planAtlasLine(geo,roadFromId,roadToId);
    if(!planned.ok||!planned.from||!planned.to){roadStatus.append(dom('strong','jh-error',`Cannot draw: ${planned.reason}`));}
    else {
      roadStatus.append(dom('span','',`Destination: ${goal.name} · ${planned.atlasUnits} atlas units (straight line; NOT an authored road or travel time).`));
      if(planned.realm===realm){
        lineLayer.append(svg('line',{x1:planned.from.x,y1:planned.from.y,x2:planned.to.x,y2:planned.to.y,class:'jh-atlas-draft-road'}));
        for(const [p,name] of /** @type {[{x:number,y:number},string][]} */ ([[planned.from,'Origin'],[planned.to,'Destination']])){
          lineLayer.append(S(svg('circle',{cx:p.x,cy:p.y,r:12,class:'jh-atlas-road-endpoint'}),name));
        }
      }
    }
    const itinerary=planTransitJourney(roadFromId,roadToId);
    if(itinerary)roadStatus.append(dom('span','','Local playable itinerary: '+itinerary.path.join(' → ')+` · ${itinerary.ticks} ticks · ${itinerary.fare} Spirit Stones. Each leg requires separate confirmation at its departure area; not a canon road.`));
    const clear=dom('button','','Clear sketch');clear.type='button';clear.addEventListener('click',()=>{roadFromId='';roadToId='';paint();});roadStatus.append(clear);
  }
  function renderDetails(){
    details.replaceChildren();if(!geo||!atlas)return;
    const loc=selected(),region=geo.regions[regionId],heading=dom('h4','',loc?.name||region?.name||`${realm} atlas`);
    details.append(heading);
    if(!loc&&!region){details.append(dom('p','jh-muted','Tap a region label or location marker to inspect its authored details. Zoom in to see individual locations in crowded regions.'));return;}
    const publicRecord=loc||region;
    details.append(dom('p','jh-muted',loc?`${loc.region} · ${loc.realm}`:`${region.realm} · ${atlas.byRegion.get(region.id)?.length||0} known locations`));
    if(publicRecord.summary)details.append(dom('p','',publicRecord.summary));
    // Establishing shot loads only on explicit location selection, saving data.
    if(loc){
      const href=remoteArt ? (localImageUrl(assetManifest?.locations?.[loc.id]) || officialLocationArt(loc.id,assetManifest)) : null;
      if(href){const shot=dom('img','jh-location-shot');shot.src=href;shot.alt=`Authored art: ${loc.name}`;
        shot.loading='lazy';shot.decoding='async';shot.referrerPolicy='no-referrer';shot.addEventListener('error',()=>shot.remove(),{once:true});details.append(shot);}
    }
    if(publicRecord.factions?.length)details.append(dom('p','jh-muted',`Factions: ${publicRecord.factions.join(' · ')}`));
    if(loc){
      const roadButtons=dom('div','jh-atlas-road-actions');
      const from=dom('button','','Start road here');from.type='button';from.addEventListener('click',()=>setRoadEndpoint('start',loc.id));
      const to=dom('button','','Set destination');to.type='button';to.disabled=!roadFromId;
      to.addEventListener('click',()=>setRoadEndpoint('end',loc.id));
      roadButtons.append(from,to);details.append(roadButtons);
    }
    if(!loc){
      if(!region)return;
      const grid=dom('div','jh-atlas-location-list');
      for(const l of atlas.byRegion.get(region.id)||[]){
        const btn=dom('button','',l.name);btn.type='button';btn.addEventListener('click',()=>activateLocation(l.id));grid.append(btn);
      }
      details.append(grid);return;
    }
    const player=getState()?.actors?.pc_001;
    if(player?.locationId===loc.id)details.append(dom('p','jh-current-position',`Current area: ${player.areaId||'unknown'}`));
    const areaRecords=loc.areas||{};const areas=Object.keys(areaRecords);
    if(areas.length){
      details.append(dom('h5','','Authored internal passages'));
      const entries=dom('div','jh-area-links');
      for(const a of areas){
        const unit=dom('div','jh-area-row');unit.append(dom('strong','',a));
        const passage=areaRecords[a];
        unit.append(dom('small','jh-muted',passage.paths.length?`Exits: ${passage.paths.join(', ')}`:'No outgoing passage'));
        if(passage.summary)unit.append(dom('small','jh-muted',passage.summary));
        if(player?.locationId===loc.id && player.areaId){
          const path=routeWithinLocation(loc.id,player.areaId,a);
          if(path){
            if(path.length>1)unit.append(dom('small','jh-muted',`Route: ${path.join(' → ')}`));
            if(path.length===2){const move=dom('button','jh-primary',`Enter ${a}`);move.type='button';
              move.addEventListener('click',async()=>{move.disabled=true;try{await onMove(a);}finally{move.disabled=false;refresh();}});
              unit.append(move);
            }
          }
        }
        entries.append(unit);
      }
      details.append(entries);
    }
    const nearby=closestPlottedLocations(geo,loc.id,4);
    if(nearby.length){
      details.append(dom('h5','','Nearby plotted locations (not travel routes)'));
      const links=dom('div','jh-nearby');
      for(const entry of nearby){const btn=dom('button','',entry.name);btn.type='button';
        btn.addEventListener('click',()=>{if(entry.realm!==realm){realm=entry.realm;realms.value=realm;atlas=realmAtlas(geo,realm);}activateLocation(entry.id);});links.append(btn);}
      details.append(links);
    }
  }
  function paint(){
    if(!atlas||!geo)return;
    const player=getState()?.actors?.pc_001;lastPlayerLocation=player?.locationId??'';lastPlayerArea=player?.areaId??'';
    const current=geo.locations[lastPlayerLocation];
    home.hidden=!current?.known;
    homeLabel.replaceChildren();
    if(current?.known){
      homeLabel.append(dom('small','','Your location'),dom('strong','',current.name),
        dom('span','',[lastPlayerArea,current.region].filter(Boolean).join(' · ')));
    }
    const target=selected();
    destination.hidden=!target?.known || target.id===lastPlayerLocation;
    destination.replaceChildren();
    if(target?.known && !destination.hidden){
      destination.append(dom('small','','Inspecting'),dom('strong','',target.name));
    }
    for(const [key,btn] of tabButtons){const on=key===realm;btn.setAttribute('aria-selected',String(on));btn.classList.toggle('is-active',on);}
    for(const [key,btn] of filterButtons){const on=key===activeFilter;btn.setAttribute('aria-pressed',String(on));btn.classList.toggle('is-active',on);}
    mapMarkers.replaceChildren();
    const roadLayer=svg('g'),markerLayer=svg('g'),regionLayer=svg('g'),selectionLayer=svg('g');
    mapMarkers.append(roadLayer,markerLayer,regionLayer,selectionLayer);
    if(paintedTerrainRealm!==realm){renderBackground(background,atlas.regions,realm,assetManifest,remoteArt);paintedTerrainRealm=realm;}
    renderRoad(roadLayer);
    const query=search.value.trim().toLocaleLowerCase();
    const {individual,clusters}=atlasMarkers(atlas,{zoom,selectedRegion:regionId,search:query,filter:activeFilter});
    const regionMatches=new Set(atlas.regions.filter(r=>!query||r.name.toLocaleLowerCase().includes(query)).map(r=>r.id));
    if(query)for(const l of individual)regionMatches.add(l.region);
    for(const r of atlas.regions){
      if(query&&!regionMatches.has(r.id))continue;
      const {x,y}=r.point;
      const group=svg('g',{role:'button',tabindex:0,'aria-label':`Region ${r.name}`});
      group.setAttribute('class',`jh-atlas-region${r.id===regionId?' jh-atlas-region-active':''}`);
      const badge=svg('rect',{x:x-98,y:y-35,width:196,height:70,rx:12});badge.setAttribute('class','jh-atlas-region-plaque');
      const label=svg('text',{x,y:y-((wrapRegionLabel(r.name,17).length-1)*13), 'text-anchor':'middle'});
      label.setAttribute('class','jh-atlas-region-text');
      const lines=wrapRegionLabel(r.name,17);
      lines.forEach((line,index)=>{const t=svg('tspan',{x,dy:index===0?'0':'26'});t.textContent=line;label.append(t);});
      group.append(badge,label);S(group,`Region ${r.name}: ${atlas.byRegion.get(r.id)?.length||0} known locations`);
      group.addEventListener('click',()=>activateRegion(r.id));
      group.addEventListener('keydown',e=>{if(preventSelect(e))activateRegion(r.id);});
      regionLayer.append(group);
    }
    for(const cluster of clusters){
      const {x,y}=cluster.point;
      const g=svg('g',{role:'button',tabindex:0,'aria-label':`${cluster.count} locations in ${cluster.regionId}`});
      g.setAttribute('class','jh-atlas-cluster');
      g.append(svg('circle',{cx:x,cy:y,r:22}),svg('text',{x,y:y+7,'text-anchor':'middle'}));
      if(g.lastChild)g.lastChild.textContent=String(cluster.count);
      S(g,`${cluster.count} authored locations — tap to expand`);
      g.addEventListener('click',()=>activateRegion(cluster.regionId));
      g.addEventListener('keydown',e=>{if(preventSelect(e))activateRegion(cluster.regionId);});
      markerLayer.append(g);
    }
    for(const l of individual){
      const {x,y}=l.point,isCurrent=player?.locationId===l.id,isSelected=l.id===locationId;
      const g=svg('g',{role:'button',tabindex:0,'aria-label':`Location ${l.name}`});
      g.setAttribute('class',`jh-atlas-location jh-atlas-pin-${l.complexityType||'simple'}${isSelected?' jh-atlas-location-active':''}${isCurrent?' jh-atlas-location-player':''}`);
      g.append(svg('circle',{cx:x,cy:y,r:17,class:'jh-atlas-hit'}),svg('circle',{cx:x,cy:y,r:isSelected?11:7,class:'jh-atlas-dot'}));
      if(isCurrent){
        g.setAttribute('aria-current','location');
        selectionLayer.append(svg('circle',{cx:x,cy:y,r:16,class:'jh-atlas-player-ring','pointer-events':'none'}));
      }
      S(g,`${l.name} — ${l.region}`);
      g.addEventListener('click',()=>activateLocation(l.id));
      g.addEventListener('keydown',e=>{if(preventSelect(e))activateLocation(l.id);});
      markerLayer.append(g);
      if(isSelected){
        const left=x>ATLAS_SIZE/2;
        const text=svg('text',{x:x+(left?-16:16),y:y<40?y+30:y-16,'text-anchor':left?'end':'start',class:'jh-atlas-selected-label'});text.textContent=l.name;selectionLayer.append(text);
      }
    }
    const count=atlas.locations.length;
    title.textContent=regionId ? `${geo.regions[regionId]?.name||realm}  ·  ${count} known sites in realm` : `${realm}  ·  ${atlas.regions.length} regions / ${count} known locations`;
    applyView();renderDetails();
    if(paintedDirectoryRealm!==realm){renderDirectory();paintedDirectoryRealm=realm;}
  }
  function renderDirectory(){
    if(!atlas)return;
    directoryHeading.textContent=`${realm.toUpperCase()} LOCATION DIRECTORY · ${atlas.locations.length} KNOWN PLACES`;
    directoryItems.replaceChildren();
    // Only region thumbnails are shown here, not every lore entry or hidden location.
    // Official Codex region thumbnails are loaded lazily from the verified source site.
    for(const region of atlas.regions){
      const b=dom('button','jh-atlas-directory-card');b.type='button';
      const entry=assetManifest?.regions?.[region.id];
      const href=remoteArt ? regionImageUrl(entry) : null;
      const icon=href?dom('img','jh-atlas-directory-thumbnail'):dom('span','jh-atlas-directory-icon',`${region.point.row+1} · ${region.point.column+1}`);
      if(href&&icon instanceof HTMLImageElement){icon.src=href;icon.alt='';icon.loading='lazy';icon.decoding='async'; icon.referrerPolicy='no-referrer'; icon.addEventListener('error',()=>{icon.replaceWith(dom('span','jh-atlas-directory-icon',`${region.point.row+1} · ${region.point.column+1}`));},{once:true});}
      const name=dom('strong','',region.name);const tally=dom('small','',`${atlas.byRegion.get(region.id)?.length||0} known sites`);
      b.append(icon,name,tally);b.addEventListener('click',()=>{activateRegion(region.id);directory.open=false;});directoryItems.append(b);
    }
  }
  /** @param {string} next */
  function switchRealm(next){
    if(!REALM_ORDER.includes(next)||!geo)return;
    realm=next;realms.value=realm;regionId='';locationId='';atlas=realmAtlas(geo,realm);resetView();paint();
  }
  /** @param {number} factor */
  function changeZoom(factor,x=ATLAS_SIZE/2,y=ATLAS_SIZE/2){
    const old=zoom;({zoom,tx,ty}=zoomAt(zoom,tx,ty,factor,x,y));
    // Pins only need regrouping when crossing the overview clustering boundary.
    if((old<1.75)!==(zoom<1.75))paint();else applyView();
  }
  /** @param {number} cx @param {number} cy */
  const clientToMap=(cx,cy)=>{const rect=image.getBoundingClientRect();return {x:(cx-rect.left)/rect.width*ATLAS_SIZE,y:(cy-rect.top)/rect.height*ATLAS_SIZE};};
  image.addEventListener('wheel',e=>{e.preventDefault();const p=clientToMap(e.clientX,e.clientY);changeZoom(e.deltaY<0?1.22:1/1.22,p.x,p.y);},{passive:false});
  image.addEventListener('dblclick',e=>{e.preventDefault();const p=clientToMap(e.clientX,e.clientY);changeZoom(1.6,p.x,p.y);});
  image.setAttribute('tabindex','0');
  image.addEventListener('keydown',e=>{
    if(e.target!==image)return;
    const delta=ATLAS_SIZE*.12, key=e.key;
    if(key==='+'||key==='='){e.preventDefault();changeZoom(1.25);}
    else if(key==='-'){e.preventDefault();changeZoom(1/1.25);}
    else if(key==='ArrowLeft'||key==='ArrowRight'||key==='ArrowUp'||key==='ArrowDown'){
      e.preventDefault();
      tx+=key==='ArrowLeft'?delta:key==='ArrowRight'?-delta:0;
      ty+=key==='ArrowUp'?delta:key==='ArrowDown'?-delta:0;
      applyView();
    }else if(key==='Home'||key==='0'){e.preventDefault();resetView();paint();}
  });
  image.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    image.setPointerCapture?.(e.pointerId);
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});dragged=false;
    if(touches.size===2){const a=[...touches.values()];pinchDistance=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);}
  });
  image.addEventListener('pointermove',e=>{
    const old=touches.get(e.pointerId);if(!old)return;
    const now={x:e.clientX,y:e.clientY};touches.set(e.pointerId,now);
    if(touches.size===2){const a=[...touches.values()],dist=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(!pinchDistance){pinchDistance=dist;return;}
      if(Math.abs(dist-pinchDistance)>1){const mid=clientToMap((a[0].x+a[1].x)/2,(a[0].y+a[1].y)/2);changeZoom(dist/pinchDistance,mid.x,mid.y);pinchDistance=dist;dragged=true;}
      return;
    }
    const rect=image.getBoundingClientRect(),dx=(now.x-old.x)/rect.width*ATLAS_SIZE,dy=(now.y-old.y)/rect.height*ATLAS_SIZE;
    if(Math.abs(dx)+Math.abs(dy)>0){tx+=dx;ty+=dy;applyView();if(Math.abs(dx)+Math.abs(dy)>2)dragged=true;}
  });
  /** @param {PointerEvent} e */
  const endTouch=e=>{if(touches.has(e.pointerId)){touches.delete(e.pointerId);if(dragged){suppressClick=true;queueMicrotask(()=>{suppressClick=false;});}if(touches.size<2)pinchDistance=0;if(!touches.size){paint();}}};
  image.addEventListener('pointerup',endTouch);image.addEventListener('pointercancel',endTouch);
  image.addEventListener('click',e=>{if(suppressClick||dragged){e.stopPropagation();e.preventDefault();dragged=false;suppressClick=false;}},true);
  realms.addEventListener('change',()=>switchRealm(realms.value));
  for(const [value,button] of tabButtons)button.addEventListener('click',()=>switchRealm(value));
  for(const [value,button] of filterButtons)button.addEventListener('click',()=>{activeFilter=value;paint();});
  const suggestions=dom('datalist');suggestions.id='jh-atlas-suggestions';search.setAttribute('list',suggestions.id);root.append(suggestions);
  search.addEventListener('input',()=>{if(!atlas)return;regionId='';locationId='';resetView();paint();});
  search.addEventListener('change',()=>{
    const match=Object.values(geo?.locations||{}).find(l=>l.known && l.name.toLocaleLowerCase()===search.value.trim().toLocaleLowerCase());
    if(!match||!geo)return;
    if(realm!==match.realm){realm=match.realm;realms.value=realm;atlas=realmAtlas(geo,realm);resetView();}
    search.value='';activeFilter='all';activateLocation(match.id);
  });
  artCheck.addEventListener('change',async()=>{
    const request=++artRequest;
    remoteArt=artCheck.checked;
    if(remoteArt&&!assetManifest){
      const assets=await loadAtlasAssets();
      if(request!==artRequest||!artCheck.checked)return;
      assetManifest=assets;
    }
    paintedTerrainRealm=null;paintedDirectoryRealm=null;paint();
  });
  plus.addEventListener('click',()=>changeZoom(1.5));minus.addEventListener('click',()=>changeZoom(1/1.5));
  fit.addEventListener('click',()=>{regionId='';locationId='';resetView();paint();});
  full.addEventListener('click',()=>{expanded=!expanded;root.classList.toggle('jh-map-expanded',expanded);full.textContent=expanded?'⤡':'⤢';full.setAttribute('aria-label',expanded?'Collapse atlas':'Expand atlas');});
  async function open(){
    if(geo){refresh();return;}
    if(opening)return opening;
    details.replaceChildren(dom('p','jh-muted','Loading authored world atlas…'));
    opening=(async()=>{
      try{
        geo=await loadGeography();
        const all=Object.values(geo.locations).filter(l=>l.known).sort((a,b)=>a.name.localeCompare(b.name));
        const fragment=document.createDocumentFragment();
        for(const loc of all){const option=dom('option');option.value=loc.name;option.label=`${loc.region} · ${loc.realm}`;fragment.append(option);}
        suggestions.replaceChildren(fragment);
        atlas=realmAtlas(geo,realm);followPlayer();paint();
      }catch(e){geo=null;atlas=null;details.replaceChildren(dom('p','jh-error',`Atlas unavailable: ${e instanceof Error?e.message:String(e)}`));}
      finally{opening=null;}
    })();
    return opening;
  }
  function refresh(){
    if(!geo)return;
    const player=getState()?.actors?.pc_001;
    if(locationId&&!geo.locations[locationId]){followPlayer();paint();return;}
    if(lastPlayerLocation!==(player?.locationId??'')||lastPlayerArea!==(player?.areaId??''))paint();
  }
  return {open,refresh,followPlayer:()=>{if(!geo)return;followPlayer();paint();}};
}
