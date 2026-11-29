import {searchCatalog} from '../../src/world/browser.js';
import {routeWithinLocation} from '../../src/world/geography.js';
import {localImageUrl} from '../../src/world/image-assets.js';
import {mountWorldMap} from '../../src/ui/map.js';
searchCatalog({locations:[{id:1,title:'x',text:'x'}]},'x');
routeWithinLocation(123,'a','b');
localImageUrl(123);
mountWorldMap(document.createElement('div'),{getState:()=>({actors:{pc_001:{areaId:123}}})});
mountWorldMap(document.createElement('div'),{onMove:async (area:number)=>area});
