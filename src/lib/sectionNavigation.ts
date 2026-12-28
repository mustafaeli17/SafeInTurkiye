import routes from '../data/sectionRoutes.json';
export type Section = keyof typeof routes;
const localGuide=import.meta.env?.DEV && import.meta.env.MODE==='safe-ai';
export function sectionFromPath(path:string,pilotBuild=false):Section|undefined {
 if((localGuide || pilotBuild) && /^\/safe-ai\/?$/.test(path))return 'assistant';
 return (Object.keys(routes) as Section[]).find(key=>routes[key].path===path.replace(/\/$/,''));
}
export function sectionPath(section:string,ownerAccess=false):string {
 if((localGuide || ownerAccess) && section==='assistant')return '/safe-ai';
 return routes[section as Section]?.path??'/';
}
/** Call only on guide routes. Drop URL questions and preserve only a previously resolved city slug. */
export function pilotGuidePath(path:string,access:boolean|null,citySlug?:string) {
 if(access===null || (!access && path.replace(/\/$/,'')===routes.assistant.path))return;
 return sectionPath('assistant',access)+(citySlug?'?city='+encodeURIComponent(citySlug):'');
}
export function transferIntent(query:string):boolean {
 return /transfer|traslado|transfert|трансфер|ترانسفير|نقل.*مطار|接机|送机|机场接送|havalimanı.*transfer/i.test(query);
}
