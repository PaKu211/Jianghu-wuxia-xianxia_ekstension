import {canPractice} from '../source-systems/training.js';
/** Character setup is a local draft. The kernel validates the same payload again at commit. */
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {getCharacterStart,listCharacterStarts} from '../source-systems/character-starts.js';
import {getExtendedStart,listExtendedStarts,creationTraitOptionsV2,requiredTraitsV2} from '../source-systems/extended-starts.js';
import {planExtendedCharacterCreation} from '../source-systems/extended-character-creation.js';
import {CURRICULUM_SKILLS} from '../source-systems/skill-curriculum.js';
import {RPG_AWAKENING_ROOTS} from '../source-systems/rpg-progression.js';
import {planCharacterCreation,creationTraitOptions,CHARACTER_CREATION_SKILL_LIMIT} from '../source-systems/character-creation.js';
import {errorMessage} from './action-controller.js';
/** @typedef {ReturnType<typeof planCharacterCreation>['payload']|import('../source-systems/extended-character-creation.js').CharacterPayloadV2} CharacterPayload */
/** @typedef {{version:1|2,name:string,locationId:string,areaOptions:readonly string[],realmOptions:readonly string[],realmId:string,requiredTraits:readonly string[],suggestedTraits:readonly string[],suggestedSkills:readonly string[],note:string,declaredLevels:readonly number[]|null}} SetupPreset */
/** @param {string} name @param {string} realmChoice @returns {SetupPreset|null} */
function setupPreset(name,realmChoice=''){
 const old=getCharacterStart(name);
 if(old)return {version:1,name,locationId:old.locationId,areaOptions:[old.areaId],realmOptions:[old.realmId],realmId:old.realmId,requiredTraits:old.requiredTraits,suggestedTraits:old.suggestedTraits,suggestedSkills:old.suggestedSkills,note:'',declaredLevels:null};
 const extended=getExtendedStart(name);if(!extended)return null;
 const realmId=extended.realmOptions.includes(realmChoice)?realmChoice:extended.suggestedRealm;
 return {version:2,name,locationId:extended.locationId,areaOptions:extended.areaOptions,realmOptions:extended.realmOptions,realmId,requiredTraits:requiredTraitsV2(name,realmId),suggestedTraits:extended.suggestedTraits,suggestedSkills:extended.suggestedSkills,note:extended.note,declaredLevels:extended.declaredLevels};
}
/** @param {CharacterPayload} draft */
const planSetup=draft=>'version' in draft?planExtendedCharacterCreation(draft):planCharacterCreation(draft);
/** @typedef {import('../world/context-contracts.js').PresentationState} PresentationState */
/** @typedef {{state:PresentationState|null,busy:boolean}} CreationStatus */
/** @param {HTMLElement} element @param {string} value */
function text(element,value){if(element.textContent!==value)element.textContent=value;}
/** @param {HTMLSelectElement} select @param {readonly string[]} names @param {string} value @param {boolean} optional */
function options(select,names,value='',optional=false){
  select.replaceChildren();
  if(optional)select.add(new Option('None selected',''));
  for(const name of names)select.add(new Option(name,name));
  if(Array.from(select.options).some(option=>option.value===value))select.value=value;
}
const FIRST_CATEGORIES=['Cultivation Realm','Cultivation Root','Physique','Cultivation Background','Professions','Extraordinary Origin','Cultivation Dao','Face & Bonds','Supernatural Mark'];
const DEFAULT_ATTRIBUTES=Object.freeze({body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11});
/** @param {{require:import('./controls.js').UIControls['require'],onCreate:(payload:CharacterPayload)=>Promise<void>}} ui */
export function mountCharacterCreation(ui){
  const control=ui.require,story=control('jh-character-story'),name=control('jh-character-name');
  const location=control('jh-character-location'),area=control('jh-character-area'),realm=control('jh-character-realm');
  const preview=control('jh-character-preview'),create=control('jh-character-create'),reset=control('jh-character-reset');
  const supported=new Set(listCharacterStarts().map(start=>start.name));
  for(const [caption,names] of [
    ['Playable beginner stories',Object.keys(REGISTRY.storyStarts).filter(key=>supported.has(key)).sort()],
    ['Extended source openings · RPG rules',listExtendedStarts().map(start=>start.name).sort()]
  ]){
    const group=document.createElement('optgroup');group.label=/** @type {string} */(caption);
    for(const key of /** @type {string[]} */(names)){const option=new Option(key,key);group.append(option);}story.append(group);
  }
  story.value='White Jade Initiate';
  /** @type {{node:HTMLSelectElement,locked:boolean}[]} */ let traitControls=[];
  /** @type {string[]} */ let fixedTraits=[];
  /** @type {HTMLSelectElement[]} */ const skillControls=[];
  /** @type {Map<string,HTMLInputElement>} */ const attributeControls=new Map();
  /** @type {CreationStatus} */ let status={state:null,busy:false};
  let planKey='',previewText='',valid=false,initialized=false;
  const skillBox=control('jh-character-skills');
  for(let i=0;i<CHARACTER_CREATION_SKILL_LIMIT;i++){
    const label=document.createElement('label'),select=document.createElement('select');
    label.append(`Skill ${i+1}`);select.dataset.skillSlot=String(i);select.setAttribute('aria-label',`Starting skill ${i+1}`);
    options(select,Object.keys(REGISTRY.skills).sort(),'',true);for(const option of Array.from(select.options))if(option.value&&!canPractice(option.value,true))option.textContent=option.value+(CURRICULUM_SKILLS.includes(option.value)?' · additional curriculum':' · innate, not trainable');select.addEventListener('change',refresh);label.append(select);skillBox.append(label);skillControls.push(select);
  }
  const attrBox=control('jh-character-attributes');
  for(const key of REGISTRY.settings.attributeNames){
    const label=document.createElement('label'),input=document.createElement('input');
    label.append(key);input.type='number';input.min='8';input.max='16';input.step='1';input.inputMode='numeric';
    input.dataset.characterAttribute=key;input.setAttribute('aria-label',`Starting ${key}`);input.value=String(DEFAULT_ATTRIBUTES[/** @type {keyof typeof DEFAULT_ATTRIBUTES} */(key)]);
    input.addEventListener('input',refresh);label.append(input);attrBox.append(label);attributeControls.set(key,input);
  }
  /** @returns {CharacterPayload} */
  function readDraft(){
    /** @type {Record<string,number>} */ const attributes={};
    for(const [key,input] of attributeControls)attributes[key]=/^\d+$/.test(input.value)?Number(input.value):NaN;
    const base={storyStart:story.value,displayName:name.value,traits:[...fixedTraits,...traitControls.map(item=>item.node.value).filter(Boolean)],skills:skillControls.map(node=>node.value).filter(Boolean),attributes,locationId:location.value};
    return getExtendedStart(story.value)?{...base,version:2,areaId:area.value||null,realmId:realm.value}:{...base,areaId:area.value};
  }
  function refresh(){
    if(!initialized){create.disabled=true;return;}
    const draft=readDraft(),preset=setupPreset(story.value,realm.value),existing=status.state;
    const allowed=!existing||(existing.revision===0&&!existing.sourceSystems);
    const key=JSON.stringify(draft);
    if(key!==planKey){
      planKey=key;valid=false;
      try{
        const plan=planSetup(draft);valid=true;
        const granted=Object.entries(plan.inventory).map(([item,quantity])=>`${quantity} × ${item}`);
        const grantSources=plan.sourcePlan.itemProvenance.map(grant=>`${grant.quantity} × ${grant.item} from ${grant.owner.replace('storyStart:','story: ')}`);
        const bonuses=Object.entries(plan.sourcePlan.attributes).map(([attribute,value])=>`${attribute} ${value>=0?'+':''}${value}`);
        previewText=[
          `${plan.payload.displayName} · ${plan.realmId}`,
          `Start: ${plan.payload.locationId}${plan.payload.areaId?' / '+plan.payload.areaId:' · whole location'}`,
          `HP ${plan.hp}/${plan.maxHp} · Qi ${plan.qi}/${plan.maxQi}`,
          `Wallet: ${plan.startingStones} Spirit Stones`,
          ...(grantSources.length?[`Grant sources:\n${grantSources.join('\n')}`]:[]),
          `Items (unequipped): ${granted.length?granted.join(' · '):'None'}`,
          `Skills: ${plan.payload.skills.join(' · ')||'None selected'}`,
          `Trait attribute bonuses: ${bonuses.join(' · ')||'None'}`,
          `Starting techniques: ${plan.sourcePlan.abilities.join(' · ')||'None'}`,
          'Attributes allocated · earned character progression begins at level 1',
          ...(preset?.version===2?['Extended opening: RPG resource and combat rules begin with this character.',...(preset.declaredLevels?[`Source opening level range: ${preset.declaredLevels.join('–')}. This is narrative background; no training sessions or earned XP are fabricated.`]:[]),...(preset.note?[preset.note]:[]),`Starting quest leads: ${plan.sourcePlan.startingQuests.join(' · ')||'None'}`,`Authored companions: ${plan.sourcePlan.startingPartyNPCs.join(' · ')||'None'} · presence and party combat are not created by this opening.`]:[]),
          'Starting choices are permanent. Additional supported skills can be learned later with study materials.',
          ...(plan.realmId==='Qi Condensation'&&!plan.payload.skills.includes('Qi Circulation')?['Cultivation advancement requires Qi Circulation. Select it now, study it later, or learn it through the White Jade first lesson.']:[]),
          ...(plan.realmId==='Uncultivated'?[plan.payload.traits.some(trait=>RPG_AWAKENING_ROOTS.includes(trait))?'Uncultivated: Qi remains zero until a supported, supervised awakening is completed through RPG progression.':'Uncultivated: this root choice has no supported supervised awakening path. The mentor ritual supports Broken Spirit Root, Mortal Spirit Root and Withered Spirit Root; changing or unsealing a root is not implemented.']:[]),
          'Starting resources come from the selected story, traits and skills. No additional starter allowance or breakthrough pill.'
        ].join('\n');
      }catch(error){previewText=preset?`Review your choices: ${errorMessage(error)}`:'This story has no validated opening mapping.';}
    }
    const attributeValues=Object.values(draft.attributes),remaining=28-attributeValues.reduce((sum,value)=>sum+value-8,0);
    const attributeValid=attributeValues.every(value=>Number.isSafeInteger(value)&&value>=8&&value<=16);
    text(control('jh-character-budget'),attributeValid?`Points remaining: ${remaining}`:'Each attribute must be a whole number from 8 to 16.');
    text(preview,allowed?previewText:'This campaign already has a character or recorded actions. Use an empty chat to create another character.');
    preview.className='jh-result '+(valid&&allowed?'':'jh-muted');
    create.textContent=existing?.revision===0?'Begin story in this new campaign':'Create character';
    create.disabled=!allowed||!valid||status.busy;
    reset.disabled=status.busy||!allowed;story.disabled=status.busy||!allowed;name.disabled=status.busy||!allowed;
    // Each supported story has an explicit source-verified location and area pair.
    location.disabled=true;area.disabled=status.busy||!allowed||!preset||preset.areaOptions.length<2;realm.disabled=status.busy||!allowed||!preset||preset.realmOptions.length<2;
    for(const item of traitControls)item.node.disabled=item.locked||status.busy||!allowed||!preset;
    for(const node of skillControls)node.disabled=status.busy||!allowed||!preset;
    for(const node of attributeControls.values())node.disabled=status.busy||!allowed||!preset;
  }
  /** @param {boolean} keepRealm */
  function chooseStory(keepRealm=false){
    initialized=true;
    const preset=setupPreset(story.value,keepRealm?realm.value:''),source=REGISTRY.storyStarts[story.value];
    options(location,preset?[preset.locationId]:source?.locations??[]);
    options(realm,preset?.realmOptions??[],preset?.realmId??'');
    options(area,preset?.areaOptions??[],preset?.areaOptions.length===1?preset.areaOptions[0]:'',preset?.areaOptions.length!==1);
    if(!preset?.areaOptions.length&&area.options[0])area.options[0].textContent='Whole location · no authored subareas';
    else if((preset?.areaOptions.length??0)>1&&area.options[0])area.options[0].textContent='Choose a public starting area…';
    text(control('jh-character-description'),(source?.description??'').replace(/\*\*([^*]+)\*\*/g,'$1'));
    text(control('jh-character-required'),preset?`Required story traits: ${preset.requiredTraits.join(' · ')}`:'This story has no validated opening mapping.');
    const traitBox=control('jh-character-traits');traitBox.replaceChildren();traitControls=[];fixedTraits=[];
    if(preset){
      const allowed=new Set(preset.version===2?creationTraitOptionsV2(preset.name,preset.realmId):creationTraitOptions(preset.realmId)),defaults=new Set([...preset.requiredTraits,...preset.suggestedTraits]);
      const appearance=document.createElement('details'),appearanceTitle=document.createElement('summary'),appearanceFields=document.createElement('div');
      appearanceTitle.textContent='Appearance and portrait preferences';appearanceFields.className='jh-creation-grid';appearance.append(appearanceTitle,appearanceFields);
      const main=document.createElement('div');main.className='jh-creation-grid';traitBox.append(main,appearance);
      const categorized=new Set(Object.values(REGISTRY.traitCategories).flatMap(row=>row.traits));
      fixedTraits=preset.requiredTraits.filter(trait=>!categorized.has(trait));
      if(fixedTraits.length){const fixed=document.createElement('p');fixed.className='jh-muted';fixed.textContent='Fixed origin traits: '+fixedTraits.join(' · ');main.append(fixed);}
      const ordered=[...FIRST_CATEGORIES,...Object.keys(REGISTRY.traitCategories).filter(category=>!FIRST_CATEGORIES.includes(category))];
      for(const category of ordered){
        const metadata=REGISTRY.traitCategories[category];if(!metadata)continue;
        const choices=metadata.traits.filter(trait=>allowed.has(trait)),required=metadata.traits.filter(trait=>preset.requiredTraits.includes(trait));
        if(!choices.length&&!required.length)continue;
        const selected=metadata.traits.filter(trait=>defaults.has(trait));
        for(let slot=0;slot<metadata.maxSelections;slot++){
          const label=document.createElement('label'),select=document.createElement('select');
          label.append(metadata.name+(metadata.maxSelections>1?` ${slot+1}`:''));
          select.dataset.category=category;select.dataset.categorySlot=String(slot);select.setAttribute('aria-label',`${category}${metadata.maxSelections>1?` ${slot+1}`:''}`);
          const locked=slot<required.length;
          options(select,locked?[required[slot]]:choices,locked?required[slot]:selected.filter(trait=>!required.includes(trait))[slot-required.length]??'',!locked);
          select.addEventListener('change',refresh);label.append(select);(FIRST_CATEGORIES.includes(category)?main:appearanceFields).append(label);traitControls.push({node:select,locked});
        }
      }
    }
    for(const [index,node] of skillControls.entries())node.value=preset?.suggestedSkills[index]??'';
    for(const [key,node] of attributeControls)node.value=String(DEFAULT_ATTRIBUTES[/** @type {keyof typeof DEFAULT_ATTRIBUTES} */(key)]);
    planKey='';refresh();
  }
  story.addEventListener('change',()=>chooseStory());realm.addEventListener('change',()=>chooseStory(true));name.addEventListener('input',refresh);location.addEventListener('change',refresh);area.addEventListener('change',refresh);
  reset.addEventListener('click',()=>chooseStory());
  create.addEventListener('click',()=>{
    if(create.disabled)return;
    // Capture and validate before handing any asynchronous work to the host controller.
    try{const captured=planSetup(readDraft()).payload;void ui.onCreate(captured);}catch(error){valid=false;text(preview,`Review your choices: ${errorMessage(error)}`);create.disabled=true;}
  });
  const setup=control('jh-character-setup');
  setup.addEventListener('toggle',()=>{if(setup.open&&!initialized)chooseStory();});
  if(setup.open)chooseStory();
  return {refresh(/** @type {CreationStatus} */ next){status=next;refresh();}};
}
