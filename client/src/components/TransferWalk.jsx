import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import Guilloche from './Guilloche';
import { money } from '../lib/format';

const STEPS = [
  ['The PIN is checked', 'Being signed in is not enough to send money. The four-digit PIN is stored only as a bcrypt hash, and changing it needs the account password.'],
  ['The request is matched to its ID', 'Each transfer carries an ID made in the browser. If you click twice or the connection drops and it is sent again, the server finds the ID and returns the first receipt. You pay once.'],
  ['The money leaves only if it is there', 'Checking the balance and taking the money happen in one database step. Two transfers racing for the same last dollar cannot both win.'],
  ['It arrives, or none of it happened', 'Taking and adding the money share one MongoDB transaction. If adding it fails, the first account is put back as it was.'],
  ['The receipt gets a fingerprint', 'The server hashes the details of the transfer and writes an audit entry with the time, address and device.'],
];

const Tick = ({ progress, at }) => {
  const drawn = useTransform(progress, [at, at + 0.05], [0, 1]);
  const fill = useTransform(progress, [at, at + 0.02], [0.25, 1]);
  return (
    <motion.svg className="tick" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="3" style={{ opacity: fill }} aria-hidden="true">
      <circle cx="12" cy="12" r="10" strokeWidth="1.5" />
      <motion.path d="M7 12.5l3.4 3.4L17 9" style={{ pathLength: drawn }} />
    </motion.svg>
  );
};

export default function TransferWalk() {
  const ref = useRef(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  const p = still ? scrollYProgress : smooth;

  // Step 3 takes the money, step 4 delivers it
  const gone = useTransform(p, [0.44, 0.52], [0, 250]);
  const got = useTransform(p, [0.66, 0.74], [0, 250]);
  const from = useTransform(gone, (n) => money(1000 - Math.round(n)));
  const to = useTransform(got, (n) => money(400 + Math.round(n)));
  const left = useTransform(p, [0.44, 0.52, 0.66, 0.74], ['20%', '50%', '50%', '80%']);
  const show = useTransform(p, [0.42, 0.46, 0.72, 0.76], [0, 1, 1, 0]);

  return (
    <div className="walk wrap" ref={ref}>
      <div className="walk-stage" aria-hidden="true">
        <div className="accounts">
          <div className="account"><Guilloche seed="ali" cy={0.36} size={0.42} /><span className="knockout">Ali</span><motion.strong className="knockout">{from}</motion.strong></div>
          <motion.div className="parcel" style={{ left, x: '-50%', opacity: show }}>$250</motion.div>
          <div className="account"><Guilloche seed="sara k" cy={0.36} size={0.42} /><span className="knockout">Sara</span><motion.strong className="knockout">{to}</motion.strong></div>
        </div>
        <ul className="checks">
          {['PIN matches', 'Not sent before', 'Balance covers it, $250 taken', '$250 delivered', 'Receipt and audit entry written'].map((label, i) => (
            <li key={label}><Tick progress={p} at={0.1 + i * 0.185} />{label}</li>
          ))}
        </ul>
      </div>
      <ol>
        {STEPS.map(([title, text]) => (
          <li key={title}><h3>{title}</h3><p>{text}</p></li>
        ))}
      </ol>
    </div>
  );
}
