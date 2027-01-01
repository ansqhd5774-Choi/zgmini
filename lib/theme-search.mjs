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
const searchMetadata=Object.freeze({
 "사물인터넷": [
  "Internet of Things",
  "IoT"
 ],
 "소셜미디어": [
  "Social Media",
  "social networks"
 ],
 "5G·차세대 통신": [
  "5G Next Generation Telecom",
  "telecommunications"
 ],
 "디지털 인프라": [
  "Digital Infrastructure"
 ],
 "인터넷 플랫폼": [
  "Internet Platforms"
 ],
 "인공지능·생성형 AI": [
  "Artificial Intelligence Generative AI",
  "AI GenAI"
 ],
 "소프트웨어": [
  "Software"
 ],
 "반도체": [
  "Semiconductor",
  "chip"
 ],
 "AI 반도체": [
  "AI Semiconductor",
  "AI chip"
 ],
 "AI·소프트웨어": [
  "AI Software"
 ],
 "데이터센터·전력": [
  "Data Center Power",
  "datacenter"
 ],
 "양자컴퓨터": [
  "Quantum Computing",
  "quantum"
 ],
 "사이버보안": [
  "Cybersecurity",
  "cyber security"
 ],
 "블록체인·디지털자산": [
  "Blockchain Digital Assets",
  "crypto"
 ],
 "AR·VR": [
  "Augmented Virtual Reality",
  "AR VR metaverse"
 ],
 "데이터센터 액체냉각": [
  "Data Center Liquid Cooling"
 ],
 "실리콘 포토닉스": [
  "Silicon Photonics"
 ],
 "핀테크": [
  "Fintech",
  "financial technology"
 ],
 "클라우드·SaaS": [
  "Cloud SaaS"
 ],
 "건설·주택": [
  "Construction Housing"
 ],
 "철강": [
  "Steel"
 ],
 "해운·물류": [
  "Shipping Logistics"
 ],
 "로봇·자동화": [
  "Robotics Automation",
  "robot"
 ],
 "우주·위성": [
  "Space Satellite"
 ],
 "자율주행": [
  "Autonomous Driving"
 ],
 "드론·UAM": [
  "Drone Urban Air Mobility",
  "eVTOL"
 ],
 "휴머노이드": [
  "Humanoid"
 ],
 "방산": [
  "Defense",
  "defence"
 ],
 "미국 인프라": [
  "US Infrastructure"
 ],
 "항공산업": [
  "Aviation Aerospace"
 ],
 "종합 신재생에너지": [
  "Renewable Energy",
  "clean energy"
 ],
 "석유·가스 생산": [
  "Oil Gas Production"
 ],
 "유전 서비스·시추": [
  "Oilfield Services Drilling"
 ],
 "에너지 파이프라인·인프라": [
  "Energy Pipeline Infrastructure"
 ],
 "정유": [
  "Oil Refining"
 ],
 "천연가스 생산": [
  "Natural Gas Production"
 ],
 "금 채굴": [
  "Gold Mining"
 ],
 "은 채굴": [
  "Silver Mining"
 ],
 "전력망·스마트그리드": [
  "Power Grid Smart Grid"
 ],
 "원전·SMR": [
  "Nuclear Small Modular Reactor",
  "SMR"
 ],
 "전고체 배터리": [
  "Solid State Battery"
 ],
 "리튬·배터리": [
  "Lithium Battery"
 ],
 "수소": [
  "Hydrogen"
 ],
 "태양광": [
  "Solar"
 ],
 "풍력": [
  "Wind Power"
 ],
 "핵융합": [
  "Nuclear Fusion"
 ],
 "탄소포집": [
  "Carbon Capture",
  "CCS"
 ],
 "희토류·핵심광물": [
  "Rare Earth Critical Minerals"
 ],
 "구리 채굴": [
  "Copper Mining"
 ],
 "환경서비스·폐기물": [
  "Environmental Services Waste Management"
 ],
 "수자원": [
  "Water Resources"
 ],
 "바이오·신약": [
  "Biotechnology Drug Development",
  "biotech"
 ],
 "의료기기": [
  "Medical Devices",
  "medtech"
 ],
 "디지털헬스": [
  "Digital Health"
 ],
 "AI 신약개발": [
  "AI Drug Discovery"
 ],
 "K-콘텐츠·드라마": [
  "K Content Drama"
 ],
 "게임·e스포츠": [
  "Gaming Esports"
 ],
 "농업·푸드체인": [
  "Agriculture Food Chain"
 ],
 "전자상거래": [
  "Ecommerce",
  "e-commerce"
 ],
 "여행·관광": [
  "Travel Tourism"
 ],
 "카지노·스포츠베팅": [
  "Casino Sports Betting"
 ],
 "반려동물 산업": [
  "Pet Industry",
  "pet care"
 ],
 "비만 치료제": [
  "Obesity Drugs",
  "GLP-1"
 ],
 "유전자 편집·유전체": [
  "Gene Editing Genomics",
  "CRISPR"
 ],
 "고령화 산업": [
  "Aging Industry"
 ],
 "대마 산업": [
  "Cannabis"
 ],
 "명품·프리미엄 소비": [
  "Luxury Premium Consumer"
 ]
});
const normalize=s=>String(s??'').normalize('NFC').toLowerCase().replace(/[\s_-]+/g,'');
export function filterThemes(themes,rawQuery=''){
 const raw=rawQuery.trim();if(!raw)return themes;
 const queries=[...new Set([raw,engToKor(raw),engToKor(raw.toLowerCase())].map(normalize))];
 return themes.filter(t=>{const fields=[t.name,t.nameEn,t.shortName,t.id,...(t.aliases??[]),...(searchMetadata[t.id]??searchMetadata[t.name]??[])].map(normalize);
 return queries.some(q=>q&&(fields.some(s=>s.includes(q))||(/^[ㄱ-ㅎ]+$/.test(q)&&getChosung(normalize(t.name)).includes(q))));
 });
}
