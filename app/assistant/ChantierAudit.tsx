'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import {chantierHref} from '@/lib/chantier-context';
import {auditChantier} from '@/lib/chantier-audit';
export default function ChantierAudit({chantier}:{chantier:string}){
 const [revision,refresh]=useState(0),[result,setResult]=useState<ReturnType<typeof auditChantier>|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;setResult(null);setError('');async function load(){try{
 const auth=await supabase.auth.getUser();if(!auth.data.user)throw Error('Connexion requise.');
 const own=await supabase.from('chantiers').select('id').eq('id',chantier).eq('user_id',auth.data.user.id).single();if(own.error||!own.data)throw Error('Chantier inaccessible.');
 const [b,p]=await Promise.all([supabase.from('coffrets').select('id,nom').eq('chantier_id',chantier),supabase.from('plans').select('id').eq('chantier_id',chantier)]);if(b.error||p.error)throw Error(b.error?.message||p.error?.message);
 const boxes=b.data||[],plans=p.data||[],ids=boxes.map(x=>x.id);
 const [c,d,s]=await Promise.all([ids.length?supabase.from('circuits').select('id,coffret_id,repere,differentiel_id').in('coffret_id',ids):{data:[],error:null},ids.length?supabase.from('differentiels').select('id,coffret_id').in('coffret_id',ids):{data:[],error:null},plans.length?supabase.from('positions_points').select('point_id,plan_id').in('plan_id',plans.map(x=>x.id)):{data:[],error:null}]);if(c.error||d.error||s.error)throw Error(c.error?.message||d.error?.message||s.error?.message);
 const circuits=c.data||[];const pts=circuits.length?await supabase.from('points_electriques').select('id,circuit_id,numero').in('circuit_id',circuits.map(x=>x.id)):{data:[],error:null};if(pts.error)throw Error(pts.error.message);
 if([boxes,plans,circuits,d.data||[],s.data||[],pts.data||[]].some(a=>a.length>=1000))throw Error('Inventaire potentiellement tronqué : pagination nécessaire.');
 if(active)setResult(auditChantier(boxes,circuits,pts.data||[],plans,s.data||[],d.data||[]));
 }catch(e){if(active)setError(e instanceof Error?e.message:'Erreur de chargement');}}void load();return()=>{active=false};},[chantier,revision]);
 return <section className="bg-white rounded-xl border p-4 space-y-3"><h2 className="font-bold text-xl">Diagnostic global du chantier</h2><button className="border rounded p-2" onClick={()=>{setResult(null);refresh(x=>x+1)}}>Actualiser le diagnostic</button>{error?<p role="alert">{error}</p>:!result?<p>Chargement…</p>:<><button className="border rounded p-2" onClick={async()=>{try{const {jsPDF}=await import('jspdf');const pdf=new jsPDF();pdf.setFontSize(18);pdf.text('ElecPlan - Inventaire de travail',15,20);pdf.setFontSize(11);let y=32;const write=(t:string)=>{for(const line of pdf.splitTextToSize(t,180) as string[]){if(y>275){pdf.addPage();y=20;}pdf.text(line,15,y);y+=6;}};write(new Date().toLocaleDateString('fr-BE'));write('Chantier : '+chantier);write(`${result.coffrets} coffrets, ${result.circuits} circuits, ${result.plans} plans`);write(`${result.places}/${result.points} points placés`);write('Inventaire uniquement - ne constitue pas un dossier de réception RGIE.');result.alerts.forEach(a=>write(a.detail));pdf.save('ElecPlan-inventaire.pdf');}catch{setError('Export impossible. Actualisez le diagnostic.');}}}>Exporter le diagnostic PDF</button><p>{result.coffrets} coffrets · {result.circuits} circuits · {result.plans} plans</p><p>{result.places}/{result.points} points placés · {result.alerts.length} observations</p>{result.alerts.map((a,i)=><div key={i} className="border-t py-2"><p>{a.detail}</p><Link className="underline" href={chantierHref('/'+a.module,chantier)}>Ouvrir le module</Link></div>)}</>}<p className="text-sm">Inventaire documentaire uniquement, sans verdict RGIE. Aucune donnée envoyée à une IA.</p></section>;
}
