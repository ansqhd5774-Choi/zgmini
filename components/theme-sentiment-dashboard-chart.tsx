'use client';
import {useEffect,useMemo,useState} from 'react';
import {assignThemeColors,rankedThemeColorIds} from '../lib/theme-series-colors.mjs';
import {createChartInspectionStore} from './chart-inspection-observer';
import SectorSentimentChart from './sector-sentiment-chart';
import {useStoredIndex} from './use-stored-index';
import {themeEtfDashboardSeries} from '../lib/theme-etf-dashboard.mjs';

type ThemePoint={date:string;score:number};
type ThemeRow={theme:string;score:number;history:ThemePoint[];delayed?:boolean;observationDate?:string};
type ThemeStoredPayload={status:string;observationDate?:string;themes?:ThemeRow[]};

// The chart is read-only: only the published D1 result can supply actual scores.
export default function ThemeSentimentDashboardChart(){
 const inspectionStore=useMemo(()=>createChartInspectionStore(),[]);
 const {payload,error}=useStoredIndex<ThemeStoredPayload>('/api/theme-fear-greed');
 const {series:publishedSeries,data,provisionalBySeries}=useMemo(()=>themeEtfDashboardSeries(error?null:payload),[error,payload]);
 const colorOrder=useMemo(()=>rankedThemeColorIds(publishedSeries,data),[publishedSeries,data]);
 const [colors,setColors]=useState<Record<string,string>>({});
 useEffect(()=>{let cancelled=false;queueMicrotask(()=>{if(!cancelled)setColors(previous=>assignThemeColors(colorOrder,previous));});return()=>{cancelled=true};},[colorOrder]);
 const series=publishedSeries.map((item:{id:string;name:string;color:string})=>({...item,color:colors[item.id]??item.color}));
 return <div style={{minWidth:0}}><SectorSentimentChart title="테마별 공포·탐욕" draggable themePicker dashboardThemeScores inspectionStore={inspectionStore} series={series} data={data} provisionalBySeries={provisionalBySeries} showProvisionalNotice={false}/></div>;
}
