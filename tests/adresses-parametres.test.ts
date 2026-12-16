import { describe, expect, it } from 'vitest';
import { ADMIN_SLUG, adminHash, tabOfSlug, type AdminTab } from '../src/state/ui';

describe('une adresse par rubrique des paramètres (F-09)', () => {
  it('donne une adresse lisible à chaque rubrique et la relit', () => {
    expect(adminHash('droits')).toBe('admin/droits');
    expect(adminHash('donnees')).toBe('admin/imports');
    expect(adminHash('env')).toBe('admin/enveloppes');
    for (const k of Object.keys(ADMIN_SLUG) as AdminTab[]) expect(tabOfSlug(ADMIN_SLUG[k])).toBe(k);
    expect(new Set(Object.values(ADMIN_SLUG)).size).toBe(Object.keys(ADMIN_SLUG).length);
  });
  it('ignore une adresse inconnue', () => {
    expect(tabOfSlug('inconnu')).toBeUndefined();
  });
});
