/** Public registry contracts, derived from the SHA-pinned public projection.
 * No runtime schema coercion: the exact generated content is hash-verified in tests.
 * @typedef {{name:string,description:string}} NamedEntry
 * @typedef {{item:string,quantity:number}} ItemGrant
 * @typedef {{type:string,variable?:string,amount:number}} Requirement
 * @typedef {{type:string,variable:string,value:number}} Bonus
 * @typedef {NamedEntry & {bonus:number,cooldown:number,requirements:Requirement[]}} Ability
 * @typedef {NamedEntry & {category:string,bonuses:Bonus[],slot?:string,tier?:string,estimatedValue?:number}} ItemType
 * @typedef {NamedEntry & {attribute:string,type:string,startingItems:ItemGrant[]}} Skill
 * @typedef {NamedEntry & {isDefault:boolean,locationAreas:string[],locations:string[],startingItems:ItemGrant[],startingPartyNPCs:string[],startingQuests:string[]}} StoryStart
 * @typedef {NamedEntry & {abilities:string[],attributes:{attribute:string,modifier:number}[],excludedBy:string[],requirements:Requirement[],resources:{modifier:number,resource:string}[],skills:{modifier:number,skill:string}[],startingItems:ItemGrant[],traitNarrativeEffects:string,unlockedBy:string[]}} Trait
 * @typedef {{name:string,custom?:string,maxSelections:number,traits:string[]}} TraitCategory
 * @typedef {NamedEntry & {difficulty:string}} GameMode
 * @typedef {NamedEntry & {attributes:Record<string,number>,gender:string,traits:string[]}} PremadeCharacter
 * @typedef {{attributeNames:string[],currency:string,maxSkillLevel:number,resourceNames:string[],tiers:Record<string,{displayName:string,generationAllowed:boolean,valueRange:{max:number,min:number}}>}} RegistrySettings
 * @typedef {{abilities:Record<string,Ability>,gameModes:Record<string,GameMode>,itemTypes:Record<string,ItemType>,premadeCharacters:PremadeCharacter[],settings:RegistrySettings,skills:Record<string,Skill>,storyStarts:Record<string,StoryStart>,traitCategories:Record<string,TraitCategory>,traits:Record<string,Trait>}} PublicRegistry
 */
/** Replace a lazy getter with the ordinary enumerable, writable data property
 * used by the historical registry. The synchronous factory runs only once.
 * @template {object} T @template {keyof T} K
 * @param {T} owner @param {K} key @param {T[K]} value @returns {T[K]}
 */
export function materializeSection(owner,key,value){
 Object.defineProperty(owner,key,{value,writable:true,enumerable:true,configurable:true});
 return value;
}
