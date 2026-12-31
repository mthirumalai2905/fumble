/** Test accounts for staging only. Live mode refuses to start if any of these rows exist. */
import { db } from './db.ts';
import { hub } from './hub.ts';
import * as D from './domain.ts';
import * as L from './ledger.ts';
import { id } from './crypto.ts';
import { live } from './config.ts';

const hosts = [
  ['Meera', 'Chai, old Kishore Kumar songs and long conversations.', ['music', 'films', 'shy'], ['hi', 'hinglish']],
  ['Kayal', 'Ilaiyaraaja at night, filter coffee in the morning.', ['music', 'food', 'advice'], ['ta']],
  ['Roohi', 'BGMI squad leader. Will roast your loadout.', ['gamer', 'bold', 'comedy'], ['hinglish', 'hi']],
  ['Nila', 'Naruto or One Piece? Choose carefully.', ['anime', 'gamer', 'shy'], ['ta', 'hinglish']],
  ['Tara', 'CSK in my heart, MI in my family. Pray for me.', ['cricket', 'comedy', 'bold'], ['hi', 'hinglish']],
  ['Yazhini', 'Reading Kalki again. Ask me about Ponniyin Selvan.', ['books', 'travel', 'films'], ['ta']],
  ['Ishita', 'Sunday markets, street chaat and too many earrings.', ['food', 'travel', 'comedy'], ['hinglish', 'hi']],
  ['Kavya', 'Carnatic practice by day, meme collecting by night.', ['music', 'comedy', 'bold'], ['ta', 'hinglish']],
  ['Zoya', 'Urdu poetry, monsoon evenings and slow replies.', ['books', 'music', 'shy'], ['hi', 'hinglish']],
  ['Thamarai', 'I know every good idli in Madurai. Ask me where to eat.', ['food', 'travel', 'advice'], ['ta']],
  ['Simran', 'Road trips, loud bhangra, zero filter.', ['travel', 'music', 'bold'], ['hinglish', 'hi']],
  ['Nandini', 'Good listener. Tea first, then your story.', ['advice', 'food', 'shy'], ['hi']],
  ['Oviya', 'First day, first show, always. Vadivelu fan forever.', ['films', 'comedy', 'food'], ['ta']],
  ['Pooja', 'Test cricket over T20. Change my mind.', ['cricket', 'bold', 'advice'], ['hi', 'hinglish']],
  ['Riya', 'Sewing my next cosplay. The wig is winning.', ['anime', 'gamer', 'shy'], ['hinglish']],
  ['Malar', 'Quiet talks after a long shift. No rush.', ['advice', 'books', 'shy'], ['ta']],
  ['Naina', 'Old Delhi walks and a phone full of door photos.', ['travel', 'books', 'films'], ['hi', 'hinglish']],
  ['Ananya', 'Valorant till two, regret by seven.', ['gamer', 'anime', 'comedy'], ['hinglish', 'hi']],
  ['Sangeetha', 'Chepauk regular. I whistle louder than you.', ['cricket', 'bold', 'comedy'], ['ta', 'hinglish']],
  ['Farah', 'Biryani debates welcome. Hyderabad wins.', ['food', 'comedy', 'bold'], ['hi', 'hinglish']],
  ['Ilakkiya', 'Writing my first novel, one page a week.', ['books', 'advice', 'shy'], ['ta']],
  ['Divya', 'Open mics, bad puns, worse timing.', ['comedy', 'films', 'bold'], ['hinglish', 'hi']],
  ['Janani', 'Ghibli films, rain and hot bajji.', ['anime', 'films', 'food'], ['ta', 'hinglish']],
  ['Aditi', 'Trekking in Himachal whenever my leave is approved.', ['travel', 'music', 'cricket'], ['hi']],
] as const;
const lines: Record<string, string[]> = {
  hinglish: ['Hi! Kaise ho? Aaj ka din kaisa raha?', 'Accha, phir kya hua?', 'Haha, sach mein? Mujhe aur batao.', 'Main bhi same sochti hoon. Tumhe sabse zyada kya pasand hai?', 'Yeh toh interesting hai!'],
  hi: ['नमस्ते! कैसे हैं आप? आज का दिन कैसा रहा?', 'अच्छा, फिर क्या हुआ?', 'सच में? और बताइए।', 'मुझे भी ऐसा ही लगता है। आपको सबसे ज़्यादा क्या पसंद है?', 'यह तो दिलचस्प है!'],
  ta: ['வணக்கம்! எப்படி இருக்கீங்க? இன்னைக்கு நாள் எப்படி போச்சு?', 'அப்படியா, அப்புறம் என்ன ஆச்சு?', 'நிஜமாவா? இன்னும் சொல்லுங்க.', 'எனக்கும் அப்படித்தான் தோணும். உங்களுக்கு என்ன ரொம்ப பிடிக்கும்?', 'சுவாரஸ்யமா இருக்கே!'],
};

export async function setupStaging() {
  if (live) {
    if ((await db.query('select 1 from users where demo limit 1')).length) throw new Error('This database has test accounts. Live mode needs a clean database.');
    return;
  }
  const host = async (uid: string, alias: string, bio: string, tags: readonly string[], langs: readonly string[], on: boolean) => {
    await db.query(`insert into users(id,role,alias,status,adult,terms_at,demo,lang,prefs) values($1,'host',$2,'active',true,now(),true,$3,'{}') on conflict do nothing`, [uid, alias, langs[0] === 'ta' ? 'ta' : 'hi']);
    await db.query(`insert into hosts(user_id,status,bio,tags,langs,chk_id,chk_selfie,chk_call,chk_bank,bank_ref,bank_last4,contract_at,verified_at,recheck_due,available) values($1,'approved',$2,$3::jsonb,$4::jsonb,'passed','passed','passed','passed','sbx_bank','4821',now(),now(),now()+interval '90 days',$5) on conflict do nothing`, [uid, bio, JSON.stringify(tags), JSON.stringify(langs), on]);
  };
  for (const [i, h] of hosts.entries()) { await host('demo-host-' + i, h[0], h[1], h[2], h[3], true); play('demo-host-' + i, lines[h[3][0]]); }
  await db.query(`update users set status='active' where demo`); await db.query(`update hosts set available=true, recheck_due=now()+interval '90 days' where user_id like 'demo-host-%'`);
  await host('demo-login-host', 'Anjali', 'Test host account. Log in as me in a second window.', ['music', 'food', 'comedy'], ['hi', 'hinglish'], false);
  await db.query(`insert into users(id,role,alias,status,adult,terms_at,demo,prefs) values('demo-login-user','user','Arjun','active',true,now(),true,'{"langs":["hi","hinglish"],"tags":["music","films"],"mode":"both","style":"light"}'),('demo-login-admin','admin','Operator','active',true,now(),true,'{}') on conflict do nothing`);
  await db.tx(q => L.post(q, 'test_grant', 'demo-login-user', 'test_grant:1', [['sys:issued', 'TOK', -700], ['u:demo-login-user:tok', 'TOK', 700], ['sys:external', 'INR', -70000], ['sys:deferred', 'INR', 70000]]));
}

/** Scripted replies so one person can try the whole flow. Always shown with a "Test" label. */
function play(uid: string, script: string[]) {
  const turn = new Map<string, number>(), quiet = (p: Promise<any>) => p.catch(() => {});
  const say = (sid: string, ms: number) => {
    setTimeout(() => hub.send(peer.get(sid) ?? '', { t: 'typing', sid }), ms / 3);
    setTimeout(() => { const n = turn.get(sid) ?? 0; turn.set(sid, n + 1); quiet(D.sendMessage(uid, sid, script[n % script.length], id())); }, ms);
  };
  const peer = new Map<string, string>();
  hub.setVirtual(uid, e => {
    if (e.t === 'request') setTimeout(() => quiet(D.acceptRequest(uid, e.id).then(async r => {
      const [s] = await db.query('select user_id from sessions where id=$1', [r.sessionId]); peer.set(r.sessionId, s.user_id);
      await D.join(uid, r.sessionId);
    })), 3500);
    if (e.t === 'extend_ask') setTimeout(() => quiet(D.acceptRequest(uid, e.id)), 2000);
    if (e.t === 'peer_joined' && e.who !== uid && !turn.has(e.id)) { turn.set(e.id, 0); say(e.id, 1500); }
    if (e.t === 'message' && e.m.from !== uid && e.m.kind === 'text') say(e.sid, 1800 + Math.random() * 1200);
  });
}
