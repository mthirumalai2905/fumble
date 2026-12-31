export const homeOf = (me: any) => !me?.user || me.user.status === 'new' ? '/start' : me.user.role === 'admin' ? '/admin' : me.user.role === 'host' ? '/host' : '/find';
