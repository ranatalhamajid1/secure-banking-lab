import { Rosette } from './Brand';

export default function Loader({ label = 'Loading' }) {
  return <div className="waiting" role="status" aria-label={label}><Rosette /></div>;
}
