// #1883: verify dynamic source and strict reader contract against retained actual data.
import {readIonqSupplementalSource} from '../../lib/ionq-supplemental-source.mjs';
import {parseIonqSupplemental,buildSupplementalMetrics,IONQ_SUPPLEMENTAL_KEY} from '../../lib/ionq-supplemental-public.mjs';
export function verifyDynamicSupplemental(file,prior,asOf){
 const body=readIonqSupplementalSource(file,asOf);
 if(!body||!prior?.body||!Array.isArray(prior.metrics))throw Error('IONQ_SUPPLEMENTAL_DYNAMIC_INVALID');
 const sig=p=>JSON.stringify([p.start,p.end,p.value,p.reason??null,p.sources.map(s=>[s.accession,s.filed,s.form,s.start,s.end,s.value])]);
 const compare=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every(s=>{const t=b.find(x=>x.id===s.id);return t&&s.points.length===t.points.length&&s.points.every((p,i)=>sig(p)===sig(t.points[i]));});
 const metrics=buildSupplementalMetrics(body),clone=x=>JSON.parse(JSON.stringify(x));
 const altered=f=>{const x=clone(body);f(x);return parseIonqSupplemental(x,asOf)===null;};
 const tests=[
 ['source-series',compare(body.series,prior.body.series)],
 ['supporting-inputs',compare(body.inputs,prior.body.inputs)],
 ['derived-values',compare(metrics,prior.metrics)],
 ['strict-roundtrip',JSON.stringify(parseIonqSupplemental(body,asOf))===JSON.stringify(body)],
 ['no-wrapper',!Object.hasOwn(body,'metrics')&&!Object.hasOwn(body,'publicationAllowed')],
 ['extra-key',altered(x=>x.unexpected=1)],
 ['wrong-ticker',altered(x=>x.ticker='OTHER')],
 ['duplicate',altered(x=>x.series[0].points.push(x.series[0].points[0]))],
 ['value-mismatch',altered(x=>x.inputs[0].points[0].value++)],
 ['future-filing',altered(x=>x.inputs[0].points[0].sources[0].filed='2099-01-01')],
 ['missing-latest',altered(x=>x.inputs[0].points.pop())],
 ['isolated-key',!['public:company:ionq:history:v1','public:company:ionq:filing:v1','public:company:ionq:technical:v1'].includes(IONQ_SUPPLEMENTAL_KEY)]
 ];
 return {status:tests.every(x=>x[1])?'CANDIDATE':'INVALID',checks:tests.map(([id,ok])=>({id,verified:ok?1:null})),counts:{source:body.series.flatMap(s=>s.points).length,inputs:body.inputs.flatMap(s=>s.points).length,derived:metrics.flatMap(s=>s.points).filter(p=>p.value!==null).length},providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
