import { describe, expect, it } from 'vitest';
import { siteGroup } from './SiteLines.tsx';

type Alert = Parameters<typeof siteGroup>[2];
const site = (patch: Partial<{ status: string; health: string; progressPct: number }> = {}) => ({ status: 'active', health: 'healthy', progressPct: 50, ...patch });
const alert = (kind: string, severity: string) => ({ kind, severity, projectId: 'p', params: {} }) as unknown as Alert;

describe('siteGroup — the one site state rule (decision 0007, spec 095)', () => {
  it('blocks only on a stop, a critical imprévu or an expired document', () => {
    expect(siteGroup(site({ status: 'suspended' }), 50, undefined)).toBe('block');
    expect(siteGroup(site(), 50, alert('incident_open', 'critical'))).toBe('block');
    expect(siteGroup(site(), 50, alert('document_expired', 'critical'))).toBe('block');
  });
  it('puts money, lateness and anything waiting under watch', () => {
    expect(siteGroup(site({ health: 'critical' }), 50, undefined)).toBe('watch');
    expect(siteGroup(site(), 50, alert('invoice_overdue', 'critical'))).toBe('watch');
    expect(siteGroup(site({ progressPct: 40 }), 50, undefined)).toBe('watch');
    expect(siteGroup(site(), 50, alert('incident_open', 'important'))).toBe('watch');
  });
  it('is on track otherwise, and done when delivered', () => {
    expect(siteGroup(site(), 52, undefined)).toBe('ok');
    expect(siteGroup(site({ status: 'pending' }), null, undefined)).toBe('ok');
    expect(siteGroup(site({ status: 'done' }), 100, alert('incident_open', 'critical'))).toBe('done');
  });
});
