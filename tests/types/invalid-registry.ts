import {REGISTRY} from '../../src/source-systems/data/public-registry.js';
import {materializeSection} from '../../src/source-systems/data/registry-contracts.js';
import {characterProgress} from '../../src/source-systems/progression.js';
REGISTRY.abilities['Sword'].cooldown='4';
materializeSection(REGISTRY,'traits',[]);
characterProgress({learnedAbilities:['Sword'],training:{Sword:{sessions:'1'}}});
