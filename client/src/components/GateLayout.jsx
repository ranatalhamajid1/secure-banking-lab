import Brand from './Brand';
import Guilloche from './Guilloche';
import ThemeToggle from './ThemeToggle';

/** Sign-in and sign-up. The art is drawn from what the visitor types, once they stop typing. */
export default function GateLayout({ seed, caption, children }) {
  return (
    <div className="gate">
      <main className="gate-form">
        <div className="spread" style={{ alignSelf: 'start', width: '100%', padding: 0, display: 'flex' }}><Brand /><ThemeToggle /></div>
        <div>{children}</div>
      </main>
      <aside className="gate-art">
        <Guilloche seed={seed} field size={0.46} cy={0.44} />
        <p><span className="knockout">{caption}</span></p>
      </aside>
    </div>
  );
}
