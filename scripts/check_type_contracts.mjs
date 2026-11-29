// The intentionally invalid fixture must fail at each exact call site. No suppressions.
import {spawnSync} from 'node:child_process';
const run=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-boundaries.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const output=(run.stdout??'')+(run.stderr??'');
const errors=output.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(run.status!==2||errors.length!==5||![6,7,8,9,10].every(n=>errors.some(line=>line.startsWith(`tests/types/invalid-boundaries.ts(${n},`)))){
  console.error(output||run.error);process.exit(1);
}
console.log('PASS: all five invalid boundary calls rejected by TypeScript');

const campaign=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-campaign.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const campaignOutput=(campaign.stdout??'')+(campaign.stderr??'');
const campaignErrors=campaignOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(campaign.status!==2||campaignErrors.length!==6||![8,9,10,11,12,13].every(n=>campaignErrors.some(line=>line.startsWith(`tests/types/invalid-campaign.ts(${n},`)))){
  console.error(campaignOutput||campaign.error);process.exit(1);
}
console.log('PASS: all six invalid campaign contracts rejected by TypeScript');

const storage=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-storage.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const storageOutput=(storage.stdout??'')+(storage.stderr??'');
const storageErrors=storageOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(storage.status!==2||storageErrors.length!==5||![4,5,6,7,8].every(n=>storageErrors.some(line=>line.startsWith(`tests/types/invalid-storage.ts(${n},`)))){console.error(storageOutput||storage.error);process.exit(1);}
console.log('PASS: all five invalid storage contracts rejected by TypeScript');

const light=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-lightweight.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const lightOutput=(light.stdout??'')+(light.stderr??'');const lightErrors=lightOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(light.status!==2||lightErrors.length!==6||![6,7,8,9,10,11].every(n=>lightErrors.some(line=>line.startsWith(`tests/types/invalid-lightweight.ts(${n},`)))){console.error(lightOutput||light.error);process.exit(1);}
console.log('PASS: all six invalid lightweight contracts rejected by TypeScript');

const atlas=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-atlas.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const atlasOutput=(atlas.stdout??'')+(atlas.stderr??'');const atlasErrors=atlasOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(atlas.status!==2||atlasErrors.length!==5||![5,6,7,8,9].every(n=>atlasErrors.some(line=>line.startsWith(`tests/types/invalid-atlas.ts(${n},`)))){console.error(atlasOutput||atlas.error);process.exit(1);}
console.log('PASS: all five invalid atlas contracts rejected by TypeScript');

const main=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-main-ui.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const mainOutput=(main.stdout??'')+(main.stderr??'');const mainErrors=mainOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(main.status!==2||mainErrors.length!==5||![5,6,7,8,9].every(n=>mainErrors.some(line=>line.startsWith(`tests/types/invalid-main-ui.ts(${n},`)))){console.error(mainOutput||main.error);process.exit(1);}
console.log('PASS: all five invalid main UI and equipment/chat contracts rejected by TypeScript');
const lazy=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-lazy.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const lazyOutput=(lazy.stdout??'')+(lazy.stderr??'');const lazyErrors=lazyOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(lazy.status!==2||lazyErrors.length!==3||![3,4,5].every(n=>lazyErrors.some(line=>line.startsWith(`tests/types/invalid-lazy.ts(${n},`)))){console.error(lazyOutput||lazy.error);process.exit(1);}
console.log('PASS: all three invalid lazy loader contracts rejected by TypeScript');
const registry=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-registry.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const registryOutput=(registry.stdout??'')+(registry.stderr??'');const registryErrors=registryOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(registry.status!==2||registryErrors.length!==3||![4,5,6].every(n=>registryErrors.some(line=>line.startsWith(`tests/types/invalid-registry.ts(${n},`)))){console.error(registryOutput||registry.error);process.exit(1);}
console.log('PASS: all three invalid registry and progression contracts rejected by TypeScript');
const core=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-core-commands.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const coreOutput=(core.stdout??'')+(core.stderr??'');const coreErrors=coreOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(core.status!==2||coreErrors.length!==5||![3,4,5,6,7].every(n=>coreErrors.some(line=>line.startsWith(`tests/types/invalid-core-commands.ts(${n},`)))){console.error(coreOutput||core.error);process.exit(1);}
console.log('PASS: five invalid basic command contracts rejected by TypeScript');
const gameplay=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-gameplay.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const gameplayOutput=(gameplay.stdout??'')+(gameplay.stderr??'');const gameplayErrors=gameplayOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(gameplay.status!==2||gameplayErrors.length!==6||![7,8,9,10,11,12].every(n=>gameplayErrors.some(line=>line.startsWith(`tests/types/invalid-gameplay.ts(${n},`)))){console.error(gameplayOutput||gameplay.error);process.exit(1);}
console.log('PASS: six invalid combat, cultivation, status and consumable contracts rejected by TypeScript');

const cast=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-combat-contracts.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const castOutput=(cast.stdout??'')+(cast.stderr??'');const castErrors=castOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(cast.status!==2||castErrors.length!==5||![5,6,7,8,9].every(n=>castErrors.some(line=>line.startsWith(`tests/types/invalid-combat-contracts.ts(${n},`)))){console.error(castOutput||cast.error);process.exit(1);}
console.log('PASS: five invalid combat cast and source-rule contracts rejected by TypeScript');
const economy=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-economy-contracts.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const economyOutput=(economy.stdout??'')+(economy.stderr??'');const economyErrors=economyOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(economy.status!==2||economyErrors.length!==5||![8,9,10,11,12].every(n=>economyErrors.some(line=>line.startsWith(`tests/types/invalid-economy-contracts.ts(${n},`)))){console.error(economyOutput||economy.error);process.exit(1);}
console.log('PASS: five invalid acquisition, NPC, economy and life contracts rejected by TypeScript');
const production=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-production-contracts.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const productionOutput=(production.stdout??'')+(production.stderr??'');const productionErrors=productionOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(production.status!==2||productionErrors.length!==6||![7,8,9,10,11,12].every(n=>productionErrors.some(line=>line.startsWith(`tests/types/invalid-production-contracts.ts(${n},`)))){console.error(productionOutput||production.error);process.exit(1);}
console.log('PASS: six invalid production, supply and verified source contracts rejected by TypeScript');
const world=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-world-contracts.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const worldOutput=(world.stdout??'')+(world.stderr??'');const worldErrors=worldOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(world.status!==2||worldErrors.length!==5||![7,8,9,10,11].every(n=>worldErrors.some(line=>line.startsWith(`tests/types/invalid-world-contracts.ts(${n},`)))){console.error(worldOutput||world.error);process.exit(1);}
console.log('PASS: five invalid ambient, quest, job and narrative contracts rejected by TypeScript');
const social=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-social-contracts.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const socialOutput=(social.stdout??'')+(social.stderr??'');const socialErrors=socialOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(social.status!==2||socialErrors.length!==5||![7,8,9,10,11].every(n=>socialErrors.some(line=>line.startsWith(`tests/types/invalid-social-contracts.ts(${n},`)))){console.error(socialOutput||social.error);process.exit(1);}
console.log('PASS: five invalid NPC social, relationship and pulse contracts rejected by TypeScript');
const transit=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-transit.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const transitOutput=(transit.stdout??'')+(transit.stderr??'');const transitErrors=transitOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(transit.status!==2||transitErrors.length!==4||![5,6,7,8].every(n=>transitErrors.some(line=>line.startsWith(`tests/types/invalid-transit.ts(${n},`)))){console.error(transitOutput||transit.error);process.exit(1);}
console.log('PASS: four invalid transit and negotiation contracts rejected by TypeScript');
const context=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-context.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const contextOutput=(context.stdout??'')+(context.stderr??'');const contextErrors=contextOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(context.status!==2||contextErrors.length!==6||![6,7,8,9,10,11].every(n=>contextErrors.some(line=>line.startsWith(`tests/types/invalid-context.ts(${n},`)))){console.error(contextOutput||context.error);process.exit(1);}
console.log('PASS: six invalid context, roleplay and prompt contracts rejected by TypeScript');
const gm=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-gm-proposal.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const gmOutput=(gm.stdout??'')+(gm.stderr??'');const gmErrors=gmOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(gm.status!==2||gmErrors.length!==5||![4,5,6,7,8].every(n=>gmErrors.some(line=>line.startsWith(`tests/types/invalid-gm-proposal.ts(${n},`)))){console.error(gmOutput||gm.error);process.exit(1);}
console.log('PASS: five invalid GM proposal and model request contracts rejected by TypeScript');
const reconcile=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-reconcile.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const reconcileOutput=(reconcile.stdout??'')+(reconcile.stderr??'');const reconcileErrors=reconcileOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(reconcile.status!==2||reconcileErrors.length!==5||![4,5,6,7,8].every(n=>reconcileErrors.some(line=>line.startsWith(`tests/types/invalid-reconcile.ts(${n},`)))){console.error(reconcileOutput||reconcile.error);process.exit(1);}
console.log('PASS: five invalid chat reconciliation contracts rejected by TypeScript');
const hostKernel=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-host-kernel.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const hostKernelOutput=(hostKernel.stdout??'')+(hostKernel.stderr??'');const hostKernelErrors=hostKernelOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(hostKernel.status!==2||hostKernelErrors.length!==5||![5,6,7,8,9].every(n=>hostKernelErrors.some(line=>line.startsWith(`tests/types/invalid-host-kernel.ts(${n},`)))){console.error(hostKernelOutput||hostKernel.error);process.exit(1);}
console.log('PASS: five invalid host and kernel contracts rejected by TypeScript');
const uiSession=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-session.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const uiSessionOutput=(uiSession.stdout??'')+(uiSession.stderr??'');const uiSessionErrors=uiSessionOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(uiSession.status!==2||uiSessionErrors.length!==4||![4,5,6,7].every(n=>uiSessionErrors.some(line=>line.startsWith(`tests/types/invalid-session.ts(${n},`)))){console.error(uiSessionOutput||uiSession.error);process.exit(1);}
console.log('PASS: four invalid session/lifecycle contracts rejected by TypeScript');
const uiControls=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-ui-controls.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const uiControlsOutput=(uiControls.stdout??'')+(uiControls.stderr??'');const uiControlsErrors=uiControlsOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(uiControls.status!==2||uiControlsErrors.length!==4||![3,4,5,6].every(n=>uiControlsErrors.some(line=>line.startsWith(`tests/types/invalid-ui-controls.ts(${n},`)))){console.error(uiControlsOutput||uiControls.error);process.exit(1);}
console.log('PASS: four invalid UI control contracts rejected by TypeScript');
const uiAction=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-action-controller.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const uiActionOutput=(uiAction.stdout??'')+(uiAction.stderr??'');const uiActionErrors=uiActionOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(uiAction.status!==2||uiActionErrors.length!==4||![4,5,6,7].every(n=>uiActionErrors.some(line=>line.startsWith(`tests/types/invalid-action-controller.ts(${n},`)))){console.error(uiActionOutput||uiAction.error);process.exit(1);}
console.log('PASS: four invalid UI transaction contracts rejected by TypeScript');
const narrator=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-narrator-controller.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const narratorOutput=(narrator.stdout??'')+(narrator.stderr??'');const narratorErrors=narratorOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(narrator.status!==2||narratorErrors.length!==4||![4,5,6,7].every(n=>narratorErrors.some(line=>line.startsWith(`tests/types/invalid-narrator-controller.ts(${n},`)))){console.error(narratorOutput||narrator.error);process.exit(1);}
console.log('PASS: four invalid narrator preference and context contracts rejected by TypeScript');
const journal=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-record-contracts.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const journalOutput=(journal.stdout??'')+(journal.stderr??'');const journalErrors=journalOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(journal.status!==2||journalErrors.length!==4||![5,6,8,9].every(n=>journalErrors.some(line=>line.startsWith(`tests/types/invalid-record-contracts.ts(${n},`)))){console.error(journalOutput||journal.error);process.exit(1);}
console.log('PASS: four invalid repository record and nullability contracts rejected by TypeScript');
const creator=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-creator.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const creatorOutput=(creator.stdout??'')+(creator.stderr??'');const creatorErrors=creatorOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(creator.status!==2||creatorErrors.length!==8||![3,4,5,6,7,8,9,10].every(n=>creatorErrors.some(line=>line.startsWith(`tests/types/invalid-creator.ts(${n},`)))){console.error(creatorOutput||creator.error);process.exit(1);}
console.log('PASS: eight invalid creator and GM4 contracts rejected by TypeScript');
const opportunities=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-opportunities.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const opOutput=(opportunities.stdout??'')+(opportunities.stderr??'');const opErrors=opOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(opportunities.status!==2||opErrors.length!==5||![4,5,6,7,8].every(n=>opErrors.some(line=>line.startsWith(`tests/types/invalid-opportunities.ts(${n},`)))){console.error(opOutput||opportunities.error);process.exit(1);}
console.log('PASS: five invalid opportunity contracts rejected by TypeScript');
const authored=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-authored-events.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const authoredOutput=(authored.stdout??'')+(authored.stderr??'');const authoredErrors=authoredOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(authored.status!==2||authoredErrors.length!==5||![5,6,7,8,9].every(n=>authoredErrors.some(line=>line.startsWith(`tests/types/invalid-authored-events.ts(${n},`)))){console.error(authoredOutput||authored.error);process.exit(1);}
console.log('PASS: five invalid authored-event contracts rejected by TypeScript');
const triggerQuests=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-trigger-quests.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const tqOutput=(triggerQuests.stdout??'')+(triggerQuests.stderr??'');const tqErrors=tqOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(triggerQuests.status!==2||tqErrors.length!==5||![6,7,8,9,10].every(n=>tqErrors.some(line=>line.startsWith(`tests/types/invalid-trigger-quests.ts(${n},`)))){console.error(tqOutput||triggerQuests.error);process.exit(1);}
console.log('PASS: five invalid trigger-quest contracts rejected by TypeScript');
const resolution=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-quest-resolution.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const qrOutput=(resolution.stdout??'')+(resolution.stderr??'');const qrErrors=qrOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(resolution.status!==2||qrErrors.length!==6||![6,7,8,9,10,11].every(n=>qrErrors.some(line=>line.startsWith(`tests/types/invalid-quest-resolution.ts(${n},`)))){console.error(qrOutput||resolution.error);process.exit(1);}
console.log('PASS: six invalid quest-resolution contracts rejected by TypeScript');
const agriculture=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-regional-agriculture.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const agricultureOutput=(agriculture.stdout??'')+(agriculture.stderr??'');const agricultureErrors=agricultureOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(agriculture.status!==2||agricultureErrors.length!==6||![4,5,6,7,8,9].every(n=>agricultureErrors.some(line=>line.startsWith(`tests/types/invalid-regional-agriculture.ts(${n},`)))){console.error(agricultureOutput||agriculture.error);process.exit(1);}
console.log('PASS: six invalid regional-agriculture contracts rejected by TypeScript');
const market=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-regional-market.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const marketOutput=(market.stdout??'')+(market.stderr??'');const marketErrors=marketOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(market.status!==2||marketErrors.length!==6||![4,5,6,7,8,9].every(n=>marketErrors.some(line=>line.startsWith(`tests/types/invalid-regional-market.ts(${n},`)))){console.error(marketOutput||market.error);process.exit(1);}
console.log('PASS: six invalid regional-market contracts rejected by TypeScript');
const story=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-procedural-story.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const storyOutput=(story.stdout??'')+(story.stderr??'');const storyErrors=storyOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(story.status!==2||storyErrors.length!==7||![2,3,4,5,6,7].every(n=>storyErrors.some(line=>line.startsWith(`tests/types/invalid-procedural-story.ts(${n},`)))){console.error(storyOutput||story.error);process.exit(1);}
console.log('PASS: six invalid procedural-story contracts rejected by TypeScript');
const designer=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-story-designer.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const designerOutput=(designer.stdout??'')+(designer.stderr??'');const designerErrors=designerOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(designer.status!==2||![3,4,5,6,7,8].every(n=>designerErrors.some(line=>line.startsWith(`tests/types/invalid-story-designer.ts(${n},`)))||designerErrors.some(line=>!/^tests\/types\/invalid-story-designer\.ts\([3-8],/.test(line))){console.error(designerOutput||designer.error);process.exit(1);}
console.log('PASS: six invalid story designer contracts rejected by TypeScript');
const causal=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-causal-story.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const causalOutput=(causal.stdout??'')+(causal.stderr??'');const causalErrors=causalOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(causal.status!==2||![2,3,4,5,6,7,8].every(n=>causalErrors.some(line=>line.startsWith(`tests/types/invalid-causal-story.ts(${n},`)))||causalErrors.some(line=>!/^tests\/types\/invalid-causal-story\.ts\([2-8],/.test(line))){console.error(causalOutput||causal.error);process.exit(1);}
console.log('PASS: seven invalid causal story contracts rejected by TypeScript');
const actionable=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-actionable-story.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const actionableOutput=(actionable.stdout??'')+(actionable.stderr??'');const actionableErrors=actionableOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(actionable.status!==2||![2,3,4,5,6,7,8].every(n=>actionableErrors.some(line=>line.startsWith(`tests/types/invalid-actionable-story.ts(${n},`)))||actionableErrors.some(line=>!/^tests\/types\/invalid-actionable-story\.ts\([2-8],/.test(line))){console.error(actionableOutput||actionable.error);process.exit(1);}
console.log('PASS: seven invalid actionable social story contracts rejected by TypeScript');
const peerInvest=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-peer-investigation.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const peerInvestOutput=(peerInvest.stdout??'')+(peerInvest.stderr??'');const peerInvestErrors=peerInvestOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(peerInvest.status!==2||![4,5,6,7,8,9].every(n=>peerInvestErrors.some(line=>line.startsWith(`tests/types/invalid-peer-investigation.ts(${n},`)))||peerInvestErrors.some(line=>!/^tests\/types\/invalid-peer-investigation\.ts\([4-9],/.test(line))){console.error(peerInvestOutput||peerInvest.error);process.exit(1);}
console.log('PASS: six invalid peer agreement and investigation contracts rejected by TypeScript');
const negotiated=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-negotiated-knowledge.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const negotiatedOutput=(negotiated.stdout??'')+(negotiated.stderr??'');const negotiatedErrors=negotiatedOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(negotiated.status!==2||![5,6,7,8,9,10].every(n=>negotiatedErrors.some(line=>line.startsWith(`tests/types/invalid-negotiated-knowledge.ts(${n},`)))||negotiatedErrors.some(line=>!/^tests\/types\/invalid-negotiated-knowledge\.ts\((?:[5-9]|10),/.test(line))){console.error(negotiatedOutput||negotiated.error);process.exit(1);}
console.log('PASS: six invalid negotiated, archive, knowledge and narrator contracts rejected by TypeScript');
const expandedQuests=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-authored-expansion.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const expandedOutput=(expandedQuests.stdout??'')+(expandedQuests.stderr??'');const expandedErrors=expandedOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(expandedQuests.status!==2||![7,8,9,10].every(n=>expandedErrors.some(line=>line.startsWith(`tests/types/invalid-authored-expansion.ts(${n},`)))||expandedErrors.some(line=>!/^tests\/types\/invalid-authored-expansion\.ts\((?:[7-9]|10),/.test(line))){console.error(expandedOutput||expandedQuests.error);process.exit(1);}
console.log('PASS: four invalid authored expansion contracts rejected by TypeScript');
const mineral=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-mineral-quest.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const mineralOutput=(mineral.stdout??'')+(mineral.stderr??'');const mineralErrors=mineralOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(mineral.status!==2||![4,5,6,7,8,9].every(n=>mineralErrors.some(line=>line.startsWith(`tests/types/invalid-mineral-quest.ts(${n},`)))||mineralErrors.some(line=>!/^tests\/types\/invalid-mineral-quest\.ts\([4-9],/.test(line))){console.error(mineralOutput||mineral.error);process.exit(1);}
console.log('PASS: six invalid mineral quest contracts rejected by TypeScript');

const antidote=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-antidote-quest.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const antidoteOutput=(antidote.stdout??'')+(antidote.stderr??'');const antidoteErrors=antidoteOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(antidote.status!==2||![4,5,6,7,8,9].every(n=>antidoteErrors.some(line=>line.startsWith(`tests/types/invalid-antidote-quest.ts(${n},`)))||antidoteErrors.some(line=>!/^tests\/types\/invalid-antidote-quest\.ts\([4-9],/.test(line))){console.error(antidoteOutput||antidote.error);process.exit(1);}
console.log('PASS: six invalid antidote quest contracts rejected by TypeScript');

const localWork=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-local-work.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const localWorkOutput=(localWork.stdout??'')+(localWork.stderr??'');const localWorkErrors=localWorkOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(localWork.status!==2||![4,5,6,7,8].every(n=>localWorkErrors.some(line=>line.startsWith(`tests/types/invalid-local-work.ts(${n},`)))||localWorkErrors.some(line=>!/^tests\/types\/invalid-local-work\.ts\([4-8],/.test(line))){console.error(localWorkOutput||localWork.error);process.exit(1);}
console.log('PASS: five invalid local field work contracts rejected by TypeScript');

const frontier=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-frontier-defense.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const frontierOutput=(frontier.stdout??'')+(frontier.stderr??'');const frontierErrors=frontierOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(frontier.status!==2||![4,5,6,7,8,9].every(n=>frontierErrors.some(line=>line.startsWith(`tests/types/invalid-frontier-defense.ts(${n},`)))||frontierErrors.some(line=>!/^tests\/types\/invalid-frontier-defense\.ts\([4-9],/.test(line))){console.error(frontierOutput||frontier.error);process.exit(1);}
console.log('PASS: six invalid frontier defense contracts rejected by TypeScript');

const seal=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-frontier-seal.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const sealOutput=(seal.stdout??'')+(seal.stderr??'');const sealErrors=sealOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(seal.status!==2||![3,4,5,6,7].every(n=>sealErrors.some(line=>line.startsWith(`tests/types/invalid-frontier-seal.ts(${n},`)))||sealErrors.some(line=>!/^tests\/types\/invalid-frontier-seal\.ts\([3-7],/.test(line))){console.error(sealOutput||seal.error);process.exit(1);}
console.log('PASS: five invalid frontier seal contracts rejected by TypeScript');

const expedition=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-permafrost-expedition.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const expeditionOutput=(expedition.stdout??'')+(expedition.stderr??'');const expeditionErrors=expeditionOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(expedition.status!==2||expeditionErrors.length!==4||![2,3,4,5].every(n=>expeditionErrors.some(line=>line.startsWith(`tests/types/invalid-permafrost-expedition.ts(${n},`)))){console.error(expeditionOutput||expedition.error);process.exit(1);}
console.log('PASS: four invalid expedition action and receipt contracts rejected by TypeScript');

const fieldEvent=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-field-event.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const fieldOutput=(fieldEvent.stdout??'')+(fieldEvent.stderr??'');const fieldErrors=fieldOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(fieldEvent.status!==2||fieldErrors.length!==3||![2,3,4].every(n=>fieldErrors.some(line=>line.startsWith(`tests/types/invalid-field-event.ts(${n},`)))){console.error(fieldOutput||fieldEvent.error);process.exit(1);}
console.log('PASS: three invalid field-event action and receipt contracts rejected by TypeScript');

const cp=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-canonical-progression.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const cpOutput=(cp.stdout??'')+(cp.stderr??'');const cpErrors=cpOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(cp.status!==2||![2,3,4,5].every(n=>cpErrors.some(line=>line.startsWith(`tests/types/invalid-canonical-progression.ts(${n},`)))||cpErrors.some(line=>!/^tests\/types\/invalid-canonical-progression\.ts\([2-5],/.test(line))){console.error(cpOutput||cp.error);process.exit(1);}
console.log('PASS: four invalid canonical progression contracts rejected by TypeScript');

const wave=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-first-wave.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const waveOutput=(wave.stdout??'')+(wave.stderr??'');const waveErrors=waveOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(wave.status!==2||![2,3,4,5,6].every(n=>waveErrors.some(line=>line.startsWith(`tests/types/invalid-first-wave.ts(${n},`)))||waveErrors.some(line=>!/^tests\/types\/invalid-first-wave\.ts\([2-6],/.test(line))){console.error(waveOutput||wave.error);process.exit(1);}
console.log('PASS: five invalid First Wave action and receipt contracts rejected by TypeScript');

const den=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-corrupted-den.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const denOutput=(den.stdout??'')+(den.stderr??'');const denErrors=denOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(den.status!==2||![2,3,4,5].every(n=>denErrors.some(line=>line.startsWith(`tests/types/invalid-corrupted-den.ts(${n},`)))||denErrors.some(line=>!/^tests\/types\/invalid-corrupted-den\.ts\([2-5],/.test(line))){console.error(denOutput||den.error);process.exit(1);}
console.log('PASS: four invalid Corrupted Den action and receipt contracts rejected by TypeScript');

const alpha=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-alpha-plea.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const alphaOutput=(alpha.stdout??'')+(alpha.stderr??'');const alphaErrors=alphaOutput.split(/\r?\n/).filter(line=>/error TS\d+:/.test(line));
if(alpha.status!==2||![2,3,4,5,6].every(n=>alphaErrors.some(line=>line.startsWith(`tests/types/invalid-alpha-plea.ts(${n},`)))||alphaErrors.some(line=>!/^tests\/types\/invalid-alpha-plea\.ts\([2-6],/.test(line))){console.error(alphaOutput||alpha.error);process.exit(1);}
console.log('PASS: five invalid Alpha Plea action and receipt contracts rejected by TypeScript');
const cleansing=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-cleansing.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const cleansingOutput=(cleansing.stdout??'')+(cleansing.stderr??''),cleansingErrors=cleansingOutput.split(/\r?\n/).filter(line=>line.includes('error TS'));
if(cleansing.status!==2||![2,3,4,5,6].every(n=>cleansingErrors.some(line=>line.startsWith(`tests/types/invalid-cleansing.ts(${n},`)))||cleansingErrors.some(line=>!/^tests\/types\/invalid-cleansing\.ts\([2-6],/.test(line))){console.error(cleansingOutput||cleansing.error);process.exit(1);}
console.log('PASS: five invalid Cleansing plan, consent, terminal and receipt contracts rejected by TypeScript');
const sealField=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-seal-field.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const sealFieldOutput=(sealField.stdout??'')+(sealField.stderr??''),sealFieldErrors=sealFieldOutput.split(/\r?\n/).filter(line=>line.includes('error TS'));
if(sealField.status!==2||sealFieldErrors.length!==5||![2,3,4,5,6].every(n=>sealFieldErrors.some(line=>line.startsWith(`tests/types/invalid-seal-field.ts(${n},`)))){console.error(sealFieldOutput||sealField.error);process.exit(1);}
console.log('PASS: five invalid Seal field action and receipt contracts rejected by TypeScript');
const hua=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-mount-hua-response.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const huaOutput=(hua.stdout??'')+(hua.stderr??''),huaErrors=huaOutput.split(/\r?\n/).filter(line=>line.includes('error TS'));
if(hua.status!==2||huaErrors.length!==5||![2,3,4,5,6].every(n=>huaErrors.some(line=>line.startsWith(`tests/types/invalid-mount-hua-response.ts(${n},`)))){console.error(huaOutput||hua.error);process.exit(1);}
console.log('PASS: five invalid Mount Hua response action and receipt contracts rejected by TypeScript');
const huaCult=spawnSync('tsc',['--noEmit','--allowJs','--checkJs','--strict','--skipLibCheck','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--lib','ES2022,DOM','--pretty','false','tests/types/invalid-mount-hua-cultivation.ts'],{encoding:'utf8',shell:process.platform==='win32'});
const huaCultOutput=(huaCult.stdout??'')+(huaCult.stderr??''),huaCultErrors=huaCultOutput.split(/\r?\n/).filter(line=>line.includes('error TS'));
if(huaCult.status!==2||huaCultErrors.length!==4||![2,3,4,5].every(n=>huaCultErrors.some(line=>line.startsWith(`tests/types/invalid-mount-hua-cultivation.ts(${n},`)))){console.error(huaCultOutput||huaCult.error);process.exit(1);}
console.log('PASS: four invalid Mount Hua cultivation action and receipt contracts rejected by TypeScript');
