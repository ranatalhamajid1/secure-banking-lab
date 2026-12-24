import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordField({ label, hint, value, onChange, autoComplete, children, ...rest }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="affix">
        <input id={id} type={shown ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete} aria-describedby={hint ? `${id}-hint` : undefined} style={{ paddingRight: '3.4rem' }} required {...rest} />
        <button type="button" className="icon-btn" onClick={() => setShown(!shown)} aria-label={shown ? 'Hide password' : 'Show password'}>
          {shown ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {children}
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
    </div>
  );
}
