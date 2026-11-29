import {applyCombatCast,previewCombatCast} from '../../src/source-systems/combat-effects.js';
import {checkAbilityUse,catalogSearch,projectEquipmentBonuses} from '../../src/source-systems/source-rules.js';
import type {CombatState,CastGate,CastRules,ActionCommand} from '../../src/source-systems/combat-effects.js';
declare const s:CombatState,c:ActionCommand,g:CastGate,r:CastRules;
applyCombatCast(s,c,g,{face:'20'},r);
previewCombatCast(s,{...c,payload:'Qi Ward'});
checkAbilityUse({learnedAbilities:['Qi Burst'],resources:{Qi:true}},'Qi Burst');
catalogSearch('abilities','',{limit:'5'});
projectEquipmentBonuses({'Mortal Iron Chainmail':'1'},{body:'Mortal Iron Chainmail'});
