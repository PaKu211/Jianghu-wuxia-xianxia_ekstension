import {syncOptions,syncMarkup} from '../../src/ui/render-stability.js';
import {sameCombatArea} from '../../src/source-systems/combat-location.js';
import {requireSamePlayerTurn} from '../../src/ai/host-turn.js';
import {previewEquippedAttack} from '../../src/source-systems/equipment-combat.js';
syncOptions(document.createElement('select'),[{label:'x',value:1}]);
syncMarkup(document.createElement('div'),42);
sameCombatArea({locationId:1},null);
requireSamePlayerTurn({chatId:2},null);
previewEquippedAttack({actors:{}},{payload:'attack'});
