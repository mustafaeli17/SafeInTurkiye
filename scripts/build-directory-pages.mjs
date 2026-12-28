import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {publishedEditorialSnapshot} from './published-editorial-snapshot.mjs';
const retired=new Set(JSON.parse(await readFile('src/data/retiredDirectory.json','utf8')).map(entry=>`/${entry.kind}/${entry.slug}`));
const entries=[];
if(process.env.VITE_PLATFORM_FOUNDATION==='true'){
 const cms=await publishedEditorialSnapshot(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_ANON_KEY);
 entries.push(...cms.filter(entry=>!retired.has(`/${entry.kind}/${entry.slug}`)));
}
const base=await readFile('dist/index.html','utf8');
const escape=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const origin='https://www.safeinturkiye.com';
const locations=[];
const routeFor=entry=>`/${entry.kind}/${entry.slug}`;
const linkFor=entry=>`<a href="${routeFor(entry)}">${escape(entry.name)}</a>`;
const safeExternal=value=>{try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?escape(url.href):null;}catch{return null;}};
const publicPaths=new Set();
for(const entry of entries){
 if(!['cities','hotels','restaurants','activities'].includes(entry.kind)||!/^[a-z0-9-]+$/.test(entry.slug))throw Error('Invalid directory path');
 const path=`/${entry.kind}/${entry.slug}`,url=origin+path;
 if(publicPaths.has(path))throw Error(`Duplicate public path: ${path}`);
 publicPaths.add(path);
 const title=escape(`${entry.name}${entry.kind==='cities'?' Travel Guide':''} | SafeInTürkiye`),description=escape(entry.description.en);
 let html=base.replace(/<title>.*?<\/title>/,`<title>${title}</title>`)
  .replace(/(<meta name="description" content=")[^"]*/,`$1${description}`)
  .replace(/(<link rel="canonical" href=")[^"]*/,`$1${url}`)
  .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g,`$1${title}`)
  .replace(/(<meta (?:property="og:description"|name="twitter:description") content=")[^"]*/g,`$1${description}`)
  .replace(/(<meta property="og:url" content=")[^"]*/,`$1${url}`);
 const website=safeExternal(entry.website);
 const schema={'@context':'https://schema.org','@type':entry.kind==='hotels'?'Hotel':entry.kind==='restaurants'?'Restaurant':entry.kind==='cities'?'TouristDestination':'Place',name:entry.name,url,description:entry.description.en,...(website?{sameAs:entry.website}:{}),...(entry.address?{address:entry.address}:{}),...(entry.phone?{telephone:entry.phone}:{})};
 html=html.replace(/<script type="application\/ld\+json">.*?<\/script>/s,`<script id="public-page-schema" type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`);
 // Visible content for everyone before JS loads, not crawler-only or hidden text.
 // React replaces this progressive fallback with the existing interactive page.
 const related=entries.filter(other=>other!==entry&&(entry.kind==='cities'?other.city===entry.name:other.city===entry.city));
 const relatedGroups=['hotels','restaurants','activities'].map(kind=>{
  const items=related.filter(other=>other.kind===kind);
  return items.length?`<section><h2>${({hotels:'Hotels',restaurants:'Restaurants',activities:'Activities'})[kind]}</h2><ul>${items.map(other=>`<li>${linkFor(other)}</li>`).join('')}</ul></section>`:'';
 }).join('');
 const body=`<main class="max-w-5xl mx-auto px-4 py-8 space-y-6"><nav aria-label="Breadcrumb"><a href="/">SafeInTürkiye</a> / ${escape(entry.name)}</nav><h1 class="text-3xl font-extrabold">${escape(entry.name)}</h1><p>${description}</p>${entry.address?`<p>${escape(entry.address)}</p>`:''}${entry.phone?`<p>${escape(entry.phone)}</p>`:''}${website?`<p><a href="${website}" rel="noopener noreferrer">Official website</a></p>`:''}${relatedGroups}</main>`;
 html=html.replace('<div id="root"></div>',`<div id="root">${body}</div>`);
 const translated=entry.kind!=='cities'&&entry.description.tr;
 const alternates=translated?`<link rel="alternate" hreflang="en" href="${url}"><link rel="alternate" hreflang="tr" href="${origin}/tr${path}"><link rel="alternate" hreflang="x-default" href="${url}">`:'';
 html=html.replace('</head>',`${alternates}</head>`);
 await mkdir(`dist${path}`,{recursive:true});await writeFile(`dist${path}/index.html`,html);locations.push(url);
 if(translated){
  const trUrl=`${origin}/tr${path}`;
  const trDescription=escape(entry.description.tr);
  const trBody=`<main class="max-w-5xl mx-auto px-4 py-8 space-y-6"><nav aria-label="Gezinme"><a href="/">SafeInTürkiye</a></nav><h1 class="text-3xl font-extrabold">${escape(entry.name)}</h1><p>${trDescription}</p>${entry.address?`<p>${escape(entry.address)}</p>`:''}${entry.phone?`<p>${escape(entry.phone)}</p>`:''}${website?`<a href="${website}">Resmî site / rezervasyon</a>`:''}<nav aria-label="Dil"><a href="${path}" hreflang="en">English</a> <a href="/tr${path}" hreflang="tr">Türkçe</a></nav></main>`;
  let trHtml=html.replace(/<html lang="[^"]*"/, '<html lang="tr"')
   .replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g,`$1${trDescription}`)
   .replace(/(<link rel="canonical" href=")[^"]*/,`$1${trUrl}`)
   .replace(/(<meta property="og:url" content=")[^"]*/,`$1${trUrl}`)
   .replace(/<script id="public-page-schema" type="application\/ld\+json">.*?<\/script>/s,`<script id="public-page-schema" type="application/ld+json">${JSON.stringify({...schema,url:trUrl,description:entry.description.tr}).replaceAll('<','\\u003c')}</script>`)
   .replace(`<div id="root">${body}</div>`,`<div id="root">${trBody}</div>`);
  await mkdir(`dist/tr${path}`,{recursive:true});await writeFile(`dist/tr${path}/index.html`,trHtml);locations.push(trUrl);
 }
}
// Shared visible content: all existing public destinations and tools, in all supported languages.
const renderer=await createServer({mode:'production',server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try{
 const {searchPage,searchPagePaths,searchPageSchema}=await renderer.ssrLoadModule('/src/lib/searchPages.ts');
 const {SearchGuide}=await renderer.ssrLoadModule('/src/components/SearchGuide.tsx');
 const {searchLanguages,localizePath}=await renderer.ssrLoadModule('/src/lib/searchLocales.ts');
 const hero=JSON.parse(await readFile('src/data/heroPhoto.json','utf8'));
 for(const path of searchPagePaths){
  const alternates=[...searchLanguages,'x-default'].map(lang=>'<link rel="alternate" hreflang="'+lang+'" href="'+origin+localizePath(path,lang==='x-default'?'en':lang)+'">').join('');
  for(const lang of searchLanguages){
   const localized=localizePath(path,lang),url=origin+localized,meta=searchPage(path,lang);
   const title=escape(meta.title),description=escape(meta.description);
   const schema=searchPageSchema(path,lang);
   const preload=path==='/'?'<link rel="preload" as="image" href="'+escape(hero.src)+'" imagesrcset="'+escape(hero.srcSet)+'" imagesizes="(max-width: 1200px) 100vw, 1180px" fetchpriority="high">':'';
   let html=base.replace(/<html lang="[^"]*"/,'<html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"')
    .replace(/<title>.*?<\/title>/,'<title>'+title+'</title>')
    .replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g,'$1'+description)
    .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g,'$1'+title)
    .replace(/(<link rel="canonical" href=")[^"]*/,'$1'+url)
    .replace(/(<meta property="og:url" content=")[^"]*/,'$1'+url)
    .replace(/<script type="application\/ld\+json">.*?<\/script>/s,'<script id="public-page-schema" type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>')
    .replace('</head>',alternates+preload+'</head>')
    .replace('<div id="root"></div>','<div id="root">'+renderToStaticMarkup(createElement(SearchGuide,{path,lang,standalone:true}))+'</div>');
   const dir='dist'+(localized==='/'?'':localized);
   await mkdir(dir,{recursive:true});await writeFile(dir+'/index.html',html);locations.push(url);
   if(path==='/guides' && renderer.config.env.VITE_SAFE_AI_PILOT==='true'){
    // Direct requests start with the public guide. Only the authenticated app can switch the UI.
    const pilotDir='dist'+localizePath('/safe-ai',lang);
    await mkdir(pilotDir,{recursive:true});
    await writeFile(pilotDir+'/index.html',html.replace('</head>','<meta id="pilot-robots" name="robots" content="noindex"></head>'));
   }
  }
 }
 // A single static error document keeps the host's 404 status. Paths with a
 // supported locale select the corresponding accessible, pre-rendered content.
 const {default:PageNotice}=await renderer.ssrLoadModule('/src/components/PageNotice.tsx');
 const {informationLanguages}=await renderer.ssrLoadModule('/src/lib/informationUi.ts');
 const notice=lang=>renderToStaticMarkup(createElement(PageNotice,{lang}));
 const variants=searchLanguages.filter(lang=>lang!=='en').map(lang=>`<template id="not-found-${lang}">${notice(lang)}</template>`).join('');
 const homes=searchLanguages.map(lang=>`<a lang="${lang}" hreflang="${lang}" href="${localizePath('/',lang)}">${escape(informationLanguages[lang])}</a>`).join(' · ');
 const styles=(base.match(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)??[]).join('');
 await writeFile('dist/404.html',`<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | SafeInTürkiye</title>${styles}<script src="/not-found-language.js" defer></script></head><body>${notice('en')}${variants}<noscript><nav aria-label="Languages" class="mx-auto max-w-xl px-6">${homes}</nav></noscript></body></html>`);
}finally{await renderer.close();}
await writeFile('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locations.map(url=>`<url><loc>${url}</loc></url>`).join('')}</urlset>`);
console.log(`Built ${locations.length} public pages with unique metadata and sitemap entries.`);
