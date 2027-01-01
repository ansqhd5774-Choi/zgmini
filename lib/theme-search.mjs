const initials=[...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const vowels=[...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const finals=['',...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const keys='rRseEfaqQtTdwWczxvgkoiOjpuPhynbml';
const letters='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅛㅜㅠㅡㅣ';
const map=Object.fromEntries([...keys].map((k,i)=>[k,letters[i]]));
const doubleV={'ㅗㅏ':'ㅘ','ㅗㅐ':'ㅙ','ㅗㅣ':'ㅚ','ㅜㅓ':'ㅝ','ㅜㅔ':'ㅞ','ㅜㅣ':'ㅟ','ㅡㅣ':'ㅢ'};
const doubleF={'ㄱㅅ':'ㄳ','ㄴㅈ':'ㄵ','ㄴㅎ':'ㄶ','ㄹㄱ':'ㄺ','ㄹㅁ':'ㄻ','ㄹㅂ':'ㄼ','ㄹㅅ':'ㄽ','ㄹㅌ':'ㄾ','ㄹㅍ':'ㄿ','ㄹㅎ':'ㅀ','ㅂㅅ':'ㅄ'};
export function getChosung(text=''){return [...text.normalize('NFC')].map(c=>{const n=c.charCodeAt(0)-44032;return n>=0&&n<11172?initials[Math.floor(n/588)]:c}).join('')}
export function engToKor(input=''){
 const a=[...input].map(c=>map[c]??map[c.toLowerCase()]??c);let out='';
 for(let i=0;i<a.length;){const c=initials.indexOf(a[i]);let v=a[i+1],step=2,f=0;
 if(c<0||!vowels.includes(v)){out+=a[i++];continue}
 if(doubleV[v+a[i+2]]){v=doubleV[v+a[i+2]];step++}
 const x=a[i+step],y=a[i+step+1];
 if(x&&finals.includes(x)&&!vowels.includes(y)){f=finals.indexOf(x);step++;if(doubleF[x+y]&&!vowels.includes(a[i+step+1])){f=finals.indexOf(doubleF[x+y]);step++}}
 out+=String.fromCharCode(44032+c*588+vowels.indexOf(v)*28+f);i+=step;
 }return out;
}
const normalize=s=>String(s??'').normalize('NFC').toLowerCase().replace(/[\s_-]+/g,'');
export function filterThemes(themes,rawQuery=''){
 const raw=rawQuery.trim();if(!raw)return themes;
 const queries=[...new Set([raw,engToKor(raw),engToKor(raw.toLowerCase())].map(normalize))];
 return themes.filter(t=>{const fields=[t.name,t.nameEn,t.shortName,t.id,...(t.aliases??[])].map(normalize);
 return queries.some(q=>q&&(fields.some(s=>s.includes(q))||(/^[ㄱ-ㅎ]+$/.test(q)&&getChosung(normalize(t.name)).includes(q))));
 });
}
