/** @typedef {{version:number,enabledAt:number,gathered:number,crafted:number,sold:number,lastGather:number|null,lastSale:number|null,produced:number,bought:number}} ProductionLedger */
/** @typedef {{version:number,enabledAt:number,donated:number,spent:number,supplies:number,baseBought:number,playerRevenue:number}} SupplyLedger */
/** @typedef {import('./acquisition.js').ShopState & {seed:string,sourceSystems?:{inventory:Record<string,number>,selectedSkills:string[],training?:Record<string,{sessions:number}>,equipped:Record<string,string>},worldLife?:{enabledAt:number},productionEconomy?:ProductionLedger,factionTreasury?:SupplyLedger,skillLearning?:import('./skill-access.js').SkillLearningLedger}} ProductionState */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
/** @param {string} code @returns {never} */
export function productionFailure(code){throw Error(code);}
