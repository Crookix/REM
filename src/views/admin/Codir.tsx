import { canAdm, dirGroups, dumCandidates, dumOwnerName, gOf, setDumOwner, supervisorId, TEAMS, USERS } from '../../state/model';
import { emit, notify } from '../../state/ui';

function DirCard({ group, adm }: { group: string; adm: boolean }) {
  const current = dumOwnerName(group);
  const managers = dumCandidates(group);
  const currentId = current ? (managers.find(m => m.nom === current)?.id || '') : '';

  const teams = TEAMS.filter((t) => gOf(t.id) === group);
  const subs = new Map<string, typeof teams>();
  for (const t of teams) {
    const key = t.sdum || '';
    if (!subs.has(key)) subs.set(key, []);
    subs.get(key)!.push(t);
  }

  const shown = new Set<string>();
  if (current) shown.add(current);

  return (
    <div className="codir-card">
      <div className="codir-head">
        <b>{group}</b>
        {adm ? (
          <select
            className="osel"
            value={currentId}
            onChange={(e) => { setDumOwner(group, e.target.value, notify); emit(); }}
          >
            <option value="" disabled>{'À affecter…'}</option>
            {managers.map((u) => (
              <option key={u.id} value={u.id}>{u.nom}</option>
            ))}
          </select>
        ) : (
          <span className={current ? 'codir-name' : 'codir-empty'}>
            {current || 'À affecter'}
          </span>
        )}
      </div>
      <div className="codir-tree">
        {[...subs.entries()].map(([sub, ts]) => {
          const supId = supervisorId(ts[0].id);
          const sup = supId ? USERS.find((x) => x.id === supId) : undefined;
          const supName = sup && !shown.has(sup.nom) ? sup.nom : null;
          if (supName) shown.add(supName);

          const visible = ts.filter((t) => !shown.has(t.mgr));
          visible.forEach((t) => shown.add(t.mgr));

          if (!sub && !visible.length) return null;

          return (
            <div key={sub || '_root'} className="codir-sub">
              {sub && (
                <div className="codir-sub-head">
                  <span className="codir-sub-name">{sub}</span>
                  {supName && <span className="codir-sub-mgr">{supName}</span>}
                </div>
              )}
              {visible.length > 0 && (
                <ul className="codir-teams">
                  {visible.map((t) => (
                    <li key={t.id}>
                      <span>{t.nom}</span>
                      <span className="codir-mgr">{t.mgr}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Codir() {
  const adm = canAdm();
  const groups = dirGroups();
  return (
    <section>
      <h2>Responsables de direction</h2>
      <p style={{ color: 'var(--mut)', fontSize: 14, margin: '0 0 16px' }}>
        {`Chaque direction doit avoir un responsable qui valide les propositions et répartit les NR.`}
      </p>
      <div className="codir-grid">
        {groups.map((g) => <DirCard key={g} group={g} adm={adm} />)}
      </div>
    </section>
  );
}
