'use client';
import { Account } from '@/components/Account';
import { ProfileForm, Selfie } from '@/components/Verify';
import { useApp } from '@/lib/client';
export default function Profile() {
  const { t, me, refresh } = useApp(), h = me.host;
  return <><h1 className="title">{t('n_profile')}</h1>{h.status === 'approved' && h.photoPending && <section className="panel stack" style={{ marginBottom: 20 }}>{h.recheckPending ? <p>{t('recheckW')}</p> : <><p>{t('photoPend')}</p><Selfie onDone={refresh} /></>}</section>}<ProfileForm /><Account /></>;
}
