import { useId } from 'react';

/** Digits only: a 4-digit PIN (hidden) or a 6-digit authenticator code (shown). */
export default function CodeField({ label, hint, value, onChange, length = 4, secret = true, ...rest }) {
  const id = useId();
  return (
    <div className="field pin">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={secret ? 'password' : 'text'} inputMode="numeric" autoComplete={secret ? 'off' : 'one-time-code'}
        maxLength={length} pattern={`\\d{${length}}`} title={`${length} digits`} placeholder={'•'.repeat(length)}
        value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))}
        style={length > 4 ? { maxWidth: '16rem' } : undefined} required {...rest} />
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}
