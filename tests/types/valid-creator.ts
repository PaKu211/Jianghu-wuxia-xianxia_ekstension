import type {GMProposal} from '../../src/ai/gm-contracts.js';
import type {CreatorPayloads,VerifiedCreatorCommand} from '../../src/creator/creator-tools.js';
export const definition:CreatorPayloads['CREATOR_DEFINE_ITEM']={itemId:'Player sword',description:'Custom',slot:'weapon',bonuses:[{type:'skill',variable:'Sword Art',value:20}],quantity:1};
export const proposal:GMProposal={version:4,kind:'CREATOR_DEFINE_ITEM',payload:definition};
export const command:VerifiedCreatorCommand={actorId:'pc_001',origin:'gm-reviewed',gmSchema:4,kind:'CREATOR_RESOURCE',payload:{resource:'hp',operation:'refill',amount:0}};
