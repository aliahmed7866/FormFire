import type {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {LibraryError,planSnapshot} from './plan-library.ts';
import {id,transaction} from './transactions.ts';
const hash=(value:any)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function text(value:any,name:string,max:number,optional=false){
 if(typeof value!=='string'||(!optional&&!value.trim())||value.trim().length>max)throw new LibraryError(`Check ${name}.`);
 return value.trim();
}
function selection(b:any){return {request_id:text(b.request_id,'the coaching request',100),template_id:text(b.template_id,'the plan',100),customisation:text(b.customisation??'','the client adjustments',10000,true)};}
export function previewPlanPublication(db:DatabaseSync,b:any){
 const input=selection(b),request=db.prepare('SELECT * FROM requests WHERE id=?').get(input.request_id) as any;
 if(!request?.active||request.kind!=='coaching')throw new LibraryError('Choose an active coaching request.',409);
 const template=db.prepare('SELECT * FROM templates WHERE id=? AND archived=0').get(input.template_id) as any;
 if(!template)throw new LibraryError('Choose an available template.');
 const user=db.prepare('SELECT id,name,email,profile,profile_version FROM users WHERE id=?').get(request.user_id) as any;
 if(!user)throw new LibraryError('Client not found.',404);
 const profile=JSON.parse(user.profile||'{}'),client={id:user.id,name:user.name,email:user.email,goals:profile.goals||'',dietary:profile.dietary||'',preferences:profile.preferences||''};
 const snapshot=planSnapshot(db,template,input.customisation,user.id);
 const version=Number((db.prepare('SELECT COALESCE(MAX(version),0)+1 n FROM assignments WHERE request_id=? AND kind=?').get(request.id,template.kind) as any).n);
 const warnings:string[]=[];
 if(snapshot.is_demo)warnings.push('This plan contains starter examples. Review suitability and tailor it before publishing.');
 if(template.kind==='meal'&&snapshot.nutrition_days.some(d=>!d.complete))warnings.push('Some daily estimates are unknown. Check numeric recipe servings and ingredient-based nutrition.');
 if(template.kind==='meal'&&!snapshot.shopping_list)warnings.push('No written shopping list is included. Add one to the template if the client needs it.');
 if(!(snapshot.workouts?.length||snapshot.meals?.length))warnings.push('This plan contains written guidance or a recipe collection, without scheduled sessions or meals.');
 // Include current client needs, referenced content and the next version in the review.
 // A different tab must not change what is published after Alex has previewed it.
 const revision=hash({input,request,client,profile_version:user.profile_version,title:template.title,template_version:template.version,kind:template.kind,version,snapshot});
 return {revision,client,request_id:request.id,template_id:template.id,template_version:template.version,title:template.title,kind:template.kind,version,snapshot,warnings};
}
export function publishPlan(db:DatabaseSync,actor:string,b:any){
 const input=selection(b),key=b.idempotency_key==null?null:text(b.idempotency_key,'the publication key',100);
 const reviewed=key!==null||b.review_revision!==undefined;
 if(reviewed&&!/^[a-f0-9]{64}$/.test(b.review_revision||''))throw new LibraryError('Preview this plan before publishing.',409);
 const digest=hash({...input,review_revision:b.review_revision??null});
 return transaction(db,()=>{
  if(key){const old=db.prepare('SELECT * FROM plan_publication_submissions WHERE actor_id=? AND submission_key=?').get(actor,key) as any;if(old){if(old.request_digest!==digest)throw new LibraryError('This publication key was already used for another review. Check the published plans before starting a new publication.',409);return {id:old.assignment_id,duplicate:true};}}
  const preview=previewPlanPublication(db,input);
  if(reviewed&&b.review_revision!==preview.revision)throw new LibraryError('The plan, client details or published version changed. Preview the latest details before publishing.',409);
  const assignmentId=id();
  db.prepare('INSERT INTO assignments(id,user_id,request_id,template_id,template_version,version,title,kind,snapshot) VALUES(?,?,?,?,?,?,?,?,?)').run(assignmentId,preview.client.id,preview.request_id,preview.template_id,preview.template_version,preview.version,preview.title,preview.kind,JSON.stringify(preview.snapshot));
  if(key)db.prepare('INSERT INTO plan_publication_submissions(actor_id,submission_key,request_digest,assignment_id) VALUES(?,?,?,?)').run(actor,key,digest,assignmentId);
  db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(id(),actor,'plan.publish',assignmentId);
  return {id:assignmentId,version:preview.version};
 });
}
