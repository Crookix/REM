import { TEAM, allowedTeams, fixedPath, hierarchy, matchesPath, scopeTeams, selectedPath, selectPath, E, type Level } from '../state/model';
import { emit, ui } from '../state/ui';
import { lc } from '../domain/format';

export function changeScope(next:string[]) {
  selectPath(next);
  ui.F={team:'',grp:'',gf:'',q:'',anc:'',al:'',st:'',age:''};
  ui.AT2=ui.HP=ui.OF.t='';
  ui.SA=false;
  ui.keepY=window.scrollY;
  ui.sel.clear();
  emit();
}
/** Niveau suivant du périmètre affiché : un groupe par direction, sous-direction ou service, trié par nom.
 *  Vide quand on est déjà au niveau des équipes. */
export function branches(ids:string[]) {
  const path=selectedPath();
  const grouped=new Map<string,{name:string; ids:string[]; path:string[]}>();
  for (const id of ids) {
    const next=hierarchy(id)[path.length];
    if (!next) continue;
    const group=grouped.get(next.key) || {name:next.name,ids:[],path:[...path,next.key]};
    group.ids.push(id);
    grouped.set(next.key,group);
  }
  return [...grouped.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr'));
}
/** Lignes d'un tableau dépliable : le niveau suivant, ou les équipes quand il n'y en a plus. */
export function levelRows(ids:string[]) {
  const groups=ids.length>1 ? branches(ids) : [];
  return groups.length
    ? groups.map(g=>({...g,leaf:false}))
    : ids.map(id=>({name:TEAM[id].nom,ids:[id],path:selectedPath(),leaf:true}));
}
/** Intitulé de la première colonne selon le niveau affiché. */
export function levelHead(ids:string[]) {
  return ids.length<2 || !branches(ids).length ? 'Équipe' : selectedPath().length ? 'Périmètre' : 'Direction';
}
/** Nom cliquable d'une ligne : descend d'un niveau, sauf au niveau des équipes. */
export function LevelName({row}:{row:{name:string; path:string[]; leaf:boolean}}) {
  return row.leaf ? <>{row.name}</> : <button className="nm" onClick={()=>changeScope(row.path)}>{row.name}<span aria-hidden="true"> ›</span></button>;
}
export function ScopePicker(){
  const ids=allowedTeams(), path=selectedPath();
  if(ids.length<2 || ui.base==='admin') return null;
  const fixe=fixedPath();
  let candidates=ids;
  const fields=[];
  const nom=perimetreFixe(ids[0],fixe.length);
  if(nom) fields.push(<p key="fixe" className="scope-fixe">Périmètre : <b>{nom}</b></p>);
  for(let i=fixe.length;i<=path.length;i++){
    const choices=new Map<string,Level>();
    for(const id of candidates){
      const n=hierarchy(id)[i];
      if(n) choices.set(n.key,n);
    }
    if(!choices.size) break;
    const items=[...choices.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr'));
    const kinds=[...new Set(items.map(n=>n.kind))];
    const label=kinds.map(k=>({DUM:'Direction',SDUM:'Sous-direction',FSDUM:'Service',Direct:'Rattachement'} as Record<string,string>)[k] || k).join(' / ');
    const prefix=path.slice(0,i);
    fields.push(<label key={i}>{label}
      <select value={path[i]||''} onChange={e=>changeScope(e.target.value?[...prefix,e.target.value]:prefix)}>
        <option value="">{kinds.length > 1 ? 'Tous' : ({DUM:'Toutes les directions', SDUM:'Toutes les sous-directions', Service:'Tous les services', FSDUM:'Tous les services', Équipe:'Toutes les équipes'} as Record<string,string>)[kinds[0]] || 'Tous'}</option>
        {items.map(n=><option key={n.key} value={n.key}>{n.name}</option>)}
      </select>
    </label>);
    if(path[i]) candidates=candidates.filter(id=>matchesPath(id,path.slice(0,i+1)));
  }
  const members=new Set(candidates);
  return <section className="scope-picker" aria-label="Périmètre affiché">
    {fields}
    <span aria-live="polite">{E.filter(e=>members.has(e.team)).length} salariés</span>
    {path.length>fixe.length && <button className="linkbtn" onClick={()=>changeScope([])}>Tout afficher</button>}
  </section>;
}
const KIND_LC:Record<string,string>={DUM:'direction',SDUM:'sous-direction',Service:'service',FSDUM:'service',Équipe:'équipe'};
/** Nom du périmètre fixe : « CPO, sous-direction de COPM » (niveau le plus bas, rattaché à son parent). */
export function perimetreFixe(id:string|undefined,n:number){
  if(!id || !n) return '';
  const h=hierarchy(id).slice(0,n), last=h[n-1], up=h[n-2];
  return up ? `${last.name}, ${KIND_LC[last.kind]||lc(last.kind)} de ${up.name}` : last.name;
}
/** Fil d'Ariane du périmètre : Direction › Sous-direction › Service › Équipe (à partir du périmètre fixe). */
export function HomePath() {
  const path=selectedPath(), id=scopeTeams()[0], fixe=fixedPath().length;
  const nodes=id ? hierarchy(id).slice(0,path.length) : [];
  return <nav className="crumb home-path" aria-label="Niveau affiché">
    <button className="lnk" aria-current={path.length===fixe?'page':undefined} onClick={()=>changeScope([])}>{fixe ? nodes[fixe-1]?.name : 'Direction'}</button>
    {nodes.slice(fixe).map((node,i)=><span key={node.key}> › <button className="lnk" aria-current={fixe+i===nodes.length-1?'page':undefined}
      onClick={()=>changeScope(path.slice(0,fixe+i+1))}>{node.name}</button></span>)}
  </nav>;
}

