'use client';
import { useParams } from 'next/navigation';
import { useApp } from '@/lib/client';
const DOCS: Record<string, [string, string][]> = {
  terms: [
    ['What this is', 'Fumble is a paid conversation service. You talk by text or voice with independent hosts. It is not a dating or matchmaking service, and we never promise a relationship, a date or a meeting.'],
    ['Who can use it', 'You must be 18 or older. We close the account of anyone younger and refund their unspent money.'],
    ['Tokens', 'One token costs ₹1 including GST. Tokens can only be used for conversations and gifts here. They cannot be withdrawn, sold or passed to someone else. They do not expire.'],
    ['When you are charged', 'A request holds tokens. If the host declines or does not answer in 10 minutes, all of them return. If she accepts but never replies, you pay nothing. If she leaves early, you pay for the minutes used. If you leave after she has replied, the full price applies.'],
    ['Conduct', 'No sexual content, threats, hate or harassment. Do not ask for or share phone numbers, UPI IDs, social accounts or money outside the app. We warn, freeze or remove accounts that break these rules.'],
    ['Hosts', 'Hosts are independent and choose when and with whom they talk. They earn rupees per session, paid weekly to an account in their own name. We do not work with agents.'],
  ],
  privacy: [
    ['What we store', 'Your phone number (encrypted), the name you show, your preferences, payments and messages. We check your date of birth and do not keep it. For hosts we keep the result of the ID check, never the ID number.'],
    ['Who can read chats', 'Messages are encrypted in transit and in storage. They are not end-to-end encrypted: trained staff can open a chat that was reported, and every look is logged. Voice calls are not recorded.'],
    ['How long', 'Chats nobody reported are erased after 90 days. Payment records are kept as long as tax law requires.'],
    ['Your choices', 'You can delete your account at any time from your profile. To see, correct or erase your data, write to the grievance contact.'],
  ],
  refunds: [
    ['Automatic', 'No answer, a decline, or a conversation where the host never replies: every token returns at once.'],
    ['Unspent tokens', 'Ask us to refund tokens you have not used. The money goes back to the payment method you used.'],
    ['Disputes', 'Open the conversation, choose Ask for a refund, and say what went wrong. We reply within 24 hours.'],
  ],
  complain: [
    ['Report a person', 'Open the conversation, tap the three dots and choose Report. If someone may be under 18 or is being forced, we freeze the account at once and look at it within 1 hour.'],
    ['Private images', 'If a private image of you was shared or someone threatens to share one, report it. We act within 2 hours.'],
    ['Emergency', 'If you are in danger, call 112. The women’s helpline is 181. For online crime, call 1930 or visit cybercrime.gov.in.'],
  ],
};
export default function Legal() {
  const { doc } = useParams<{ doc: string }>(), { t, config } = useApp(), d = DOCS[doc] ?? DOCS.terms, g = config?.grievance;
  return <div className="legal"><h1>{t(DOCS[doc] ? doc : 'terms')}</h1>
    {config?.mode === 'staging' && <p className="mute small">Draft for the lawyer to review. English only until the wording is final.</p>}
    {d.map(([h, b]) => <section key={h}><h2>{h}</h2><p>{b}</p></section>)}<section><h2>Grievance officer</h2><p>{g?.name ? `${g.name}, ${g.email}${g.phone ? ', ' + g.phone : ''}` : 'To be named before launch.'}</p></section></div>;
}
