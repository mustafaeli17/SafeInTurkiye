import PageLoading from './components/PageLoading';
import PageNotice from './components/PageNotice';
import { useEffect, useState, lazy, Suspense } from 'react';
import App from './App';
import {sectionFromPath} from './lib/sectionNavigation';
import {pilotBuild} from './services/safeAiPilot';
import {navigateTo,useBrowserLocation} from './lib/browserNavigation';
import {retiredPlannerLocation} from './lib/retiredPlannerLocation';
import {retiredDirectoryDestination} from './lib/retiredDirectory';
import SiteInformation from './components/SiteInformation';
import {parseLocalePath} from './lib/searchLocales';
import { directoryEntry, registerPublishedEntry } from './lib/directory';
import type { DirectoryEntry } from './lib/directory';
import {publicCities} from './lib/publicRoutes';
import {foundationEnabled} from './lib/foundationConfig';
const DirectoryDetail=lazy(()=>import('./components/DirectoryDetail'));
export default function TravelApp() {
  const location=useBrowserLocation();
  const {path,lang:language}=parseLocalePath(location.split('?')[0]);
  useEffect(()=>{
    const destination=retiredPlannerLocation(location+window.location.hash);
    if(destination)navigateTo(destination,{replace:true,scroll:false,state:window.history.state});
  },[location]);
  const [remote,setRemote]=useState<{path:string;entry?:DirectoryEntry;error?:boolean}|null>(null);
  const [requestVersion,setRequestVersion]=useState(0);
  const cmsPattern=/^(?:\/tr)?\/(hotels|restaurants|activities)\/([a-z0-9-]+)\/?$/;
  const legacyPattern=/^\/(hotels|restaurants|activities)\/[a-z0-9-]+--([a-f0-9-]{36})\/?$/;
  const match=path.match(foundationEnabled?cmsPattern:legacyPattern);
  useEffect(()=>{
    const route=path.match(foundationEnabled?/^(?:\/tr)?\/(hotels|restaurants|activities)\/([a-z0-9-]+)\/?$/:/^\/(hotels|restaurants|activities)\/[a-z0-9-]+--([a-f0-9-]{36})\/?$/);
    const retiredDestination=retiredDirectoryDestination(path);
    if(retiredDestination){navigateTo(retiredDestination,{replace:true});return;}
    if(!route){return;}
    let cancelled=false;
    void (async()=>{
      try {
        const {requireSupabase}=await import('./lib/supabase');
        if(cancelled)return;
        const {data,error}=await requireSupabase().from(route[1]).select('*, city:cities(name)').eq(foundationEnabled?'public_slug':'id',route[2]).eq('active',true).eq('status','PUBLISHED').abortSignal(AbortSignal.timeout(12000)).maybeSingle();
        if(cancelled)return;
        setRemote({path,...(error?{error:true}:data?{entry:registerPublishedEntry(data,route[1])}:{})});
      }catch { if(!cancelled)setRemote({path,error:true}); }
    })();
    return()=>{cancelled=true;};
  },[path,requestVersion]);
  const localized=language!=='en';
  const entryPath=path;
  const candidate=match ? (remote?.path===path?remote.entry:undefined) : directoryEntry(entryPath);
  const entry=localized&&!candidate?.description[language]?undefined:candidate;
  const back=()=>navigateTo('/');
  const city=publicCities.find(item=>path.replace(/\/$/,'')===`/cities/${item.slug}`);
  const section=sectionFromPath(path,pilotBuild);
  if(['/privacy','/terms','/about','/contact'].includes(path))return <SiteInformation page={path.slice(1) as 'privacy'|'terms'|'about'|'contact'} initialLanguage={language}/>;
  if(section||city||path==='/')return <App initialLanguage={language}/>;
  if(match && remote?.path!==path)return <PageLoading lang={language}/>;
  if(path!=='/'&&!entry)return <PageNotice lang={language} onRetry={match && remote?.error?()=>{
    setRemote(null);
    setRequestVersion(version=>version+1);
  }:undefined}/>;
  return entry ? <Suspense fallback={<PageLoading lang={language}/>}><DirectoryDetail key={entry.id} entry={entry} lang={language} onBack={back}/></Suspense> : <App/>;
}
