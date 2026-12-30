// Reuse the actually installed common registry; public/private decisions stay per registration.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {PAID_DAILY_MODE,hasDailyThemeInput} from '../../worker/theme-paid-contract.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const need=(ok,code)=>{if(!ok)throw Object.assign(Error(code),{code});};
// Immutable definitions remain intact. A revision is bound to the exact
// definition, hashed evidence and its separate existing publication approval.
export function readConfiguredAumRevision({dataRoot,registration,readEvidence}){
 const d=registration.definition,file=path.join(dataRoot,'theme-config','aum-revisions',d.id+'.json');
 if(!fs.existsSync(file))return {rows:readEvidence(dataRoot,d.aumEvidence).rows,revisionSha256:null};
 const stat=fs.lstatSync(file);
 need(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1&&stat.size<=16384&&
  path.resolve(fs.realpathSync(file)).toLowerCase()===path.resolve(file).toLowerCase(),'PAID_THEME_AUM_REVISION_FILE');
 const bytes=fs.readFileSync(file),revision=JSON.parse(bytes);
 need(revision.schema==='ZGMINI_CONFIGURED_AUM_REVISION_V1'&&revision.themeId===d.id&&
  revision.definitionSha256===registration.sha256&&revision.authorized===true&&
  typeof revision.approvalReference==='string'&&revision.approvalReference.trim(),'PAID_THEME_AUM_REVISION_BINDING');
 const evidence=readEvidence(dataRoot,revision.aumEvidence);
 need(evidence.schema==='ZGMINI_THEME_AUM_EVIDENCE_V1'&&evidence.themeId===d.id&&
  evidence.datedOfficialAumApproved===true&&Array.isArray(evidence.rows)&&
  evidence.rows.length===d.etfs.length&&new Set(evidence.rows.map(r=>r.ticker)).size===d.etfs.length&&
  evidence.rows.every(r=>d.etfs.includes(r.ticker)&&Number.isFinite(r.aumUsd)&&r.aumUsd>0&&
   /^\d{4}-\d{2}-\d{2}$/.test(r.aumAsOf)&&Number.isFinite(Date.parse(r.aumAsOf+'T00:00:00Z'))&&
   new Date(r.aumAsOf+'T00:00:00Z').toISOString().slice(0,10)===r.aumAsOf&&/^https:\/\//.test(r.sourceUrl)),
  'PAID_THEME_AUM_REVISION_EVIDENCE');
 return {rows:evidence.rows,revisionSha256:sha(bytes)};
}
export const aumRevisionApprovalMatches=(approval,revisionSha256)=>
 (approval.aumRevisionSha256??null)===revisionSha256;
// V2 is intentionally private to older running Core versions that do not
// understand the new daily roster/revision. V1 registrations stay compatible.
export const configuredPublicationSchemaMatches=(approval,theme)=>
 approval.schema==='ZGMINI_CONFIGURED_PUBLIC_APPROVAL_V1'||
 approval.schema==='ZGMINI_CONFIGURED_PUBLIC_APPROVAL_V2'&&
 approval.sourcePriceMode===PAID_DAILY_MODE&&hasDailyThemeInput(theme);
export async function loadPaidRegistry(dataRoot){
 const home=path.join(dataRoot,'pc-writer','theme-config-tool'),active=JSON.parse(fs.readFileSync(path.join(home,'ACTIVE_RUNTIME.json')));
 need(/^[a-f0-9]{16}$/.test(active.version),'PAID_THEME_INSTALLED_VERSION');const root=path.join(home,'versions',active.version);
 const names=['theme-platform-operational.mjs','theme-config-registry.mjs','theme-config-score.mjs'];
 for(const name of names){const rel='scripts/pc-writer/'+name;need(sha(fs.readFileSync(path.join(root,rel)))===active.manifest[rel],'PAID_THEME_REGISTRY_SOURCE_SHA');}
 const operational=await import(pathToFileURL(path.join(root,'scripts/pc-writer/theme-platform-operational.mjs')).href);
 const registration=await import(pathToFileURL(path.join(root,'scripts/pc-writer/theme-config-registry.mjs')).href);
 const scorer=await import(pathToFileURL(path.join(root,'scripts/pc-writer/theme-config-score.mjs')).href);
 const registered=registration.listRegistered(dataRoot),sources=operational.loadOperationalSources({sourceRoot:root});
 const registry=operational.buildOperationalRegistry({sources,registrations:registered});
 const aum=JSON.parse(fs.readFileSync(path.join(root,'config/theme-nine-r26-official-aum-evidence.json')));
 const space=JSON.parse(fs.readFileSync(path.join(root,'scripts/pc-writer/theme-space-satellite-r23-dated-aum-evidence.json')));
 const aumByTheme={};
 for(const t of registry.themes){
  if(t.operational.family==='r37')aumByTheme[t.id]=aum.rows;
  else if(t.operational.family==='space')aumByTheme[t.id]=space.rows;
  else if(t.operational.family==='configured'){
   const r=registered.find(r=>r.definition.id===t.id),revision=readConfiguredAumRevision({dataRoot,registration:r,readEvidence:scorer.readConfiguredEvidence});
   aumByTheme[t.id]=revision.rows;
   if(revision.revisionSha256)t.operational.aumRevisionSha256=revision.revisionSha256;
   // The existing exact approval format is reused; development registrations remain private.
   const file=path.join(dataRoot,'theme-config','public-approvals',t.id+'.json');
   if(fs.existsSync(file)){const a=JSON.parse(fs.readFileSync(file));
    t.public=Boolean(configuredPublicationSchemaMatches(a,t)&&a.themeId===t.id&&a.definitionSha256===r.sha256&&aumRevisionApprovalMatches(a,revision.revisionSha256)&&a.profile===t.methodologyVersion&&a.selectionReviewed===true&&a.publicationAuthorized===true&&a.derivedOnlyNoRaw===true&&JSON.stringify(a.etfs)===JSON.stringify(t.etfs)&&a.rights?.mode==='VERIFIED_DERIVED_PUBLICATION_RIGHTS'&&a.rights.evidenceReference&&Date.parse(a.approvedAt)<=Date.now()&&Date.parse(a.expiresAt)>Date.now());
   }
  }
 }
 const symbols=[...new Set(registry.themes.filter(t=>t.enabled).flatMap(t=>[...t.etfs,t.benchmark]))].sort();
 return {registry,aumByTheme,symbols,sourceSha:active.sourceSha,registrySha256:sha(JSON.stringify(registry))};
}
