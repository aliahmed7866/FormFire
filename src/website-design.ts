import '../public/site-design.js';
export const siteDesign=(globalThis as any).FormFireSite;
export const designDefaults=siteDesign.defaults;
export const designChoices=siteDesign.choices;
export function designInput(value:any,previous:any){
 if(value===undefined)return {...designDefaults,...previous};
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Choose your website appearance.');
 const out={...designDefaults,...previous};
 for(const [key,allowed] of Object.entries({palette:['herb','paprika','ink'],shape:['arch','rounded'],hero_art:Object.keys(siteDesign.artworks),about_art:Object.keys(siteDesign.artworks)})){
  if(!(allowed as string[]).includes(value[key]))throw Error('Choose one of the available '+key.replaceAll('_',' ')+' options.');
  out[key]=value[key];
 }
 for(const key of ['portfolio_sections','business_sections']){
  const list=value[key];if(!Array.isArray(list)||list.length>designDefaults[key].length||new Set(list).size!==list.length||list.some(item=>!designDefaults[key].includes(item)))throw Error('Choose each homepage section at most once.');
  out[key]=[...list];
 }
 return out;
}
