/** Print a fresh genuine engine fixture to stdout; no private data. */
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:'quest-ui-sample'})).state;
const p=getCharacterStart('Hearth and Home');
const r=await repo.dispatch({commandId:'quest_ui_character',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,actorId:'pc_001',origin:'manual-ui',kind:'CHARACTER_CREATE',payload:{storyStart:p.name,displayName:'Quest UI Witness',traits:[...new Set([...p.requiredTraits,...p.suggestedTraits])],skills:['Qi Circulation'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId}});
if(!r.ok)throw Error(r.code);
console.log(JSON.stringify(r.nextState));
