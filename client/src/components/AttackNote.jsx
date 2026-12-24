import { useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import Guilloche from './Guilloche';

const API = import.meta.env.PROD ? '/api' : 'http://localhost:5000/api';

// "none" as the signing method: a classic forged JWT that careless servers accept
const encode = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const FORGED = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ id: '000000000000000000000001', isTemp: true })}.`;

const ATTACKS = [
  {
    id: 'injection',
    name: 'Log in without a password',
    method: 'POST', path: '/auth/login',
    body: { email: { $ne: null }, password: { $ne: null } },
    why: 'The email and password are MongoDB operators that mean "anything". The login only accepts plain text, so they never reach the database.',
  },
  {
    id: 'admin',
    name: 'Download the list of customers',
    method: 'GET', path: '/admin/users',
    why: 'This route checks for a signed session first and an admin role second. Your browser sent neither.',
  },
  {
    id: 'forged',
    name: 'Skip the 2FA code with a forged token',
    method: 'POST', path: '/auth/2fa/verify',
    body: { tempToken: FORGED, code: '000000' },
    why: 'The token claims to need no signature. The server checks every token against its own secret, so the claim is worth nothing.',
  },
  {
    id: 'transfer',
    name: "Send someone else's money",
    method: 'POST', path: '/transactions/transfer',
    body: { receiverEmail: 'me@example.com', amount: 1000, pin: '0000', requestId: 'stolen' },
    why: 'A transfer needs a session, that account\'s PIN and enough balance. It stopped at the first one.',
  },
];

const shown = (body) => JSON.stringify(body, (k, v) => (k === 'tempToken' ? `${v.slice(0, 18)}...` : v));

export default function AttackNote({ children }) {
  const [active, setActive] = useState(null);
  const [reply, setReply] = useState(null);
  const jolt = useMotionValue(0);
  const phase = useMotionValue(0);
  const still = useReducedMotion();
  const noteRef = useRef(null);

  const send = async (attack) => {
    setActive(attack);
    setReply(null);
    if (window.matchMedia('(max-width: 920px)').matches) {
      noteRef.current.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
    }

    const from = phase.get();
    const drift = still ? null : animate(phase, from + 60, { duration: 60, ease: 'linear' });
    if (!still) animate(jolt, 1, { duration: 0.22, ease: 'easeOut' });

    const started = performance.now();
    let result;
    try {
      const res = await fetch(API + attack.path, {
        method: attack.method,
        headers: { 'Content-Type': 'application/json' },
        body: attack.body && JSON.stringify(attack.body),
        signal: AbortSignal.timeout(60000),
      });
      const ms = Math.round(performance.now() - started);
      const data = await res.json().catch(() => ({}));
      result = { status: res.status, message: data.message, ms };
    } catch {
      result = { failed: true };
    }

    // Leave the pattern shaken long enough to be seen, then let it spring back
    const spent = performance.now() - started;
    if (!still && spent < 650) await new Promise((done) => setTimeout(done, 650 - spent));
    setReply({ id: attack.id, ...result });
    if (still) return;
    animate(jolt, 0, { type: 'spring', stiffness: 90, damping: 9 }).then(() => drift.stop());
  };

  const waiting = active && !reply;
  const refused = reply && !reply.failed && reply.status >= 400;

  return (
    <div className="hero wrap">
      <div className="hero-copy">
        {children}
        <ul className="attacks" aria-label="Attacks to try">
          {ATTACKS.map((attack) => (
            <li key={attack.id}>
              <button type="button" onClick={() => send(attack)} disabled={!!waiting}>
                {active?.id === attack.id && <motion.span layoutId="attack-mark" className="mark" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                <span>{attack.name}</span>
                <span>{active?.id === attack.id && waiting ? 'Sending' : 'Try it'}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <div className="note" ref={noteRef}>
          <Guilloche seed="securebank-one-thousand" field cx={0.66} cy={0.5} size={0.56} jolt={jolt} phase={phase} />
          <div className="note-face">
            <span><span className="serial knockout">SB 2026 001000</span></span>
            <span className="value"><span className="knockout">1000<small>play dollars in every new account</small></span></span>
          </div>
          <AnimatePresence>
            {reply && !reply.failed && (
              <motion.div
                key={reply.id + reply.status}
                className={refused ? 'stamp' : 'stamp through'}
                initial={still ? { opacity: 0, x: 0, y: '-50%', rotate: -9 } : { opacity: 0, scale: 1.9, y: '-50%', rotate: -2 }}
                animate={{ opacity: 1, scale: 1, y: '-50%', rotate: -9 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ type: 'spring', stiffness: 520, damping: 24 }}
              >
                {reply.status === 429 ? 'Slow down' : refused ? 'Refused' : 'Got through'}
                <small>status {reply.status}, {reply.ms} ms</small>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="exchange" aria-live="polite">
          {!active && <p className="soft">Pick an attack. Your browser sends the real request to this site&rsquo;s own server, and the answer is stamped on the note.</p>}
          {active && (
            <dl>
              <dt>Sent</dt>
              <dd><code>{active.method} /api{active.path}{active.body ? ` ${shown(active.body)}` : ''}</code></dd>
              <dt>Answer</dt>
              <dd>
                {waiting && <span className="soft">Waiting for the server. If it was asleep, this can take up to a minute.</span>}
                {reply?.failed && 'The server did not answer. Try again in a moment.'}
                {reply && !reply.failed && <code>{reply.status} {reply.message}</code>}
              </dd>
            </dl>
          )}
          {refused && reply.status !== 429 && <p>{active.why}</p>}
          {reply?.status === 429 && <p>You have sent a lot of requests, so the rate limiter has stepped in. That is one of the defences too.</p>}
        </div>
      </div>
    </div>
  );
}
