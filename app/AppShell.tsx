'use client';
import {useEffect,useState,type ReactNode} from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {supabase} from '@/lib/supabase';
import {chantierHref} from '@/lib/chantier-context';
const gestion=[['Tableau de bord','/'],['Clients','/clients'],['Chantiers','/?vue=chantiers'],['Devis','/devis'],['Factures','/factures'],['Suivi commercial','/commercial'],['Planning','/planning'],['Matériel','/materiel'],['Bibliothèque','/bibliotheque'],['Paramètres','/parametres'],['Administration','/administration'],['Portail (prototype)','/portail']];
const technique=[['Coffrets électriques','/coffrets'],['Générateur de circuits','/generateur'],['Schéma unifilaire','/unifilaire'],['Plan de position','/plan'],['Dossier électrique (PDF)','/dossier-rgie']];
export default function AppShell({children}:{children:ReactNode}){
 const path=usePathname(),router=useRouter();const [search,S]=useState(''),[collapsed,C]=useState(false),[nom,N]=useState(''),[error,E]=useState(''),[vue,V]=useState<'mobile'|'ordi'>('ordi'),[ouvert,O]=useState(false);
 useEffect(()=>{O(false)},[path,search]);
 useEffect(()=>{let v:string|null=null;try{v=localStorage.getItem('ep-vue')}catch{}V(v==='mobile'||v==='ordi'?v:(window.innerWidth<761?'mobile':'ordi'))},[]);
 useEffect(()=>{const m=document.querySelector('meta[name=viewport]');if(m)m.setAttribute('content',vue==='ordi'?'width=1280':'width=device-width, initial-scale=1')},[vue]);
 const changerVue=()=>{const n=vue==='mobile'?'ordi':'mobile';V(n);try{localStorage.setItem('ep-vue',n)}catch{}};
 useEffect(()=>{const sync=()=>S(window.location.search);sync();window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync)},[path]);
 const id=new URLSearchParams(search).get('chantier')||'';const dossier=!!id&&(path==='/dossier'||path==='/photos'||path==='/plans-techniques'||path==='/points'||technique.some(x=>x[1]===path));
 useEffect(()=>{let active=true;N('');if(dossier)void(async()=>{const a=await supabase.auth.getUser();if(!a.data.user)return;const r=await supabase.from('chantiers').select('nom,client').eq('id',id).eq('user_id',a.data.user.id).maybeSingle();if(active)N(r.data?`${r.data.client||''} · ${r.data.nom}`:'Chantier indisponible');})();return()=>{active=false}},[id,dossier]);
 if(path==='/login')return <>{children}</>;
 const link=(label:string,href:string)=><Link key={href} href={href} className={path===href.split('?')[0]?'ep-active':''} onClick={()=>S(href.includes('?')?'?'+href.split('?')[1]:'')}>{label}</Link>;
 return <div className={`ep-shell ep-vue-${vue} ${ouvert?'ep-menu-ouvert':''} ${collapsed?'ep-hidden-menu':''}`}><aside className="ep-sidebar"><button className="ep-close" onClick={()=>O(false)}>✕ Fermer le menu</button><div className="ep-brand">⚡ Elec<span>Plan</span> <small>PRO</small></div>{dossier?<><nav>{link('← Retour à la gestion','/clients')}<h2>DOSSIER CHANTIER</h2><p style={{padding:8,fontWeight:700}}>{nom}</p>{link('Vue générale',chantierHref('/dossier',id))}{link('Photos du chantier',chantierHref('/photos',id))}<h2>TECHNIQUE</h2>{technique.map(([l,p])=>link(l,chantierHref(p,id)))}</nav></>:<nav><h2>GESTION</h2>{gestion.map(([l,p])=>link(l,p))}</nav>}<button className="ep-toggle" onClick={async()=>{const r=await supabase.auth.signOut();if(r.error)E(r.error.message);else router.replace('/login')}}>Déconnexion</button>{error&&<p role="alert">{error}</p>}</aside><section className="ep-content"><header className="ep-workbar"><button onClick={()=>vue==='mobile'?O(!ouvert):C(!collapsed)}>{vue==='mobile'?'☰ Menu':collapsed?'☰ Afficher le menu':'☰ Masquer le menu'}</button><button onClick={changerVue}>{vue==='mobile'?'🖥 Vue ordinateur':'📱 Vue mobile'}</button>{dossier&&<strong>{nom}</strong>}</header><div key={path+search}>{children}</div></section></div>
}
