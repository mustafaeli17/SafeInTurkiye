import {useState} from 'react';
import {budgetIsCurrent,budgetReviewExpiresAt,taxiBudgetFor,taxiBudgets} from '../lib/taxiBudget';

const localDate=new Intl.DateTimeFormat('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Europe/Istanbul'});
const dayMs=86_400_000;

// Failed source checks are for editors only. Never feed their dates into fare eligibility.
const checkedOn='2026-12-29';
const pending:Record<string,[string,string]>={
  Ankara:['Yolcu tarifesi eksik. CMK gider sınırı taksimetre ücreti vermiyor.','https://www.ankarabarosu.org.tr/serve/file/89e2b198-3c7e-11f1-965f-000c29c9dfce/cmktaksiut.pdf'],
  Aydın:['Efeler, Kuşadası ve Didim için onaylı ücret cetveli gerekiyor.','https://aydin.bel.tr/Content/files/duyurular/ula%C5%9F%C4%B1m/ticari%20taksiler.pdf#page=4'],
  Bursa:['Mart tarifesinden sonra bildirilen değişikliğin tutarları teyit bekliyor.','https://www.bursa.bel.tr/storage/medya/meclis_karar_yeni/15nr3g4dc0pw80o.pdf'],
  Denizli:['Kasım değişikliği için ticari taksi ücret eki gerekiyor.','https://www.denizli.bel.tr/kurumsal/belgeler/meclis-kararlari'],
  Muğla:['Şubat cetvelinden sonraki olası artış için güncel meclis eki gerekiyor.','https://panel.mugla.bel.tr/uploads/mecliskarartr/12d4b6f6-d0fe-409d-b51e-d0c8735f509c_40-Ek.pdf#page=1'],
  Nevşehir:['Tarife kopyasında karar tarihi ve numarası boş. Göreme ve Ürgüp kapsamı belirsiz.','https://ndhabercomtr.teimg.com/ndhaber-com-tr/uploads/2026/04/point-blur-apr062026-174820.jpg'],
  Trabzon:['626 sayılı kararın ilk 5 km ve sonraki mesafe için ücret cetveli eksik.','https://kurumsal.trabzon.bel.tr/Upload/ToplantiKarar/20261021033830Znnqw.pdf'],
};

export default function TaxiBudgetReview(){
  const [now,setNow]=useState(()=>Date.now());
  const rows=Object.entries(taxiBudgets).map(([city,budget])=>{
    const due=budgetReviewExpiresAt(budget.reviewedAt);
    const current=budgetIsCurrent(budget.reviewedAt,now);
    const status=current ? (due-now<=7*dayMs?'7 gün içinde':'Güncel')
      : now<due ? 'Tarihi kontrol edin' : taxiBudgetFor(city,now) ? 'Kontrol gecikti' : 'Süresi doldu';
    const note=budget.reviewedAt<checkedOn && now>=Date.parse(checkedOn+'T00:00:00+03:00') ? pending[city] : undefined;
    return {city,budget,due,status,note};
  }).sort((a,b)=>a.due-b.due||a.city.localeCompare(b.city,'tr'));
  const needingReview=rows.filter(row=>row.status!=='Güncel').length;
  return <details className="admin-panel" onToggle={event=>{if(event.currentTarget.open)setNow(Date.now());}}>
    <summary className="min-h-11 cursor-pointer font-bold">Taksi tahminleri · {rows.length} şehir{needingReview>0&&<span className="ms-2 text-amber-800">Kontrol bekleyen {needingReview}</span>}</summary>
    <p>İlçeye özel tarifelerde kalkış ilçesi esas alınır. Yerel bütçe tahminleri sınırlı bölgelerde geçerli olabilir. Belge incelemesi tek başına son doğrulama tarihini yenilemez.</p>
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-start text-sm">
        <caption className="sr-only">Yerel taksi tahminleri için kaynak kontrol tarihleri, Türkiye saati</caption>
        <thead><tr>{['Şehir','Son doğrulama','Sonraki kontrol','Durum','Kaynaklar'].map(label=><th key={label} scope="col" className="p-2 text-start">{label}</th>)}</tr></thead>
        <tbody>{rows.map(({city,budget,due,status,note})=><tr key={city} className="border-t border-slate-200 align-top">
          <th scope="row" className="p-2 text-start">{city}</th>
          <td className="p-2"><time dateTime={budget.reviewedAt}>{localDate.format(Date.parse(budget.reviewedAt+'T00:00:00+03:00'))}</time></td>
          <td className="p-2">{localDate.format(due)}</td>
          <td className="p-2">
            <span className={'whitespace-nowrap '+(status==='Güncel'?'text-slate-600':'font-semibold text-amber-800')}>{status}</span>
            {note && <div className="min-w-52 max-w-xs mt-1 text-slate-700">
              <time dateTime={checkedOn}>{localDate.format(Date.parse(checkedOn+'T00:00:00+03:00'))}</time> · {note[0]}{' '}
              <a className="text-blue-700 underline" href={note[1]} target="_blank" rel="noopener noreferrer">Belgeyi incele</a>
            </div>}
          </td>
          <td className="p-2">{budget.sources.map(url=><a key={url} className="block py-1 text-blue-700 underline" href={url} target="_blank" rel="noopener noreferrer">{new URL(url).hostname.replace(/^www\./,'')}</a>)}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </details>;
}
