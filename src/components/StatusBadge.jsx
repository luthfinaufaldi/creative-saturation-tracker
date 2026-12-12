import { STATUS } from '../lib/saturation.js';

// Status color always comes with an icon and a label, never color alone.
const META = {
  [STATUS.FATIGUED]: { icon: '▲', cls: 'critical' },
  [STATUS.WATCH]: { icon: '●', cls: 'warning' },
  [STATUS.HEALTHY]: { icon: '✓', cls: 'good' },
  [STATUS.LEARNING]: { icon: '…', cls: 'neutral' },
};

export default function StatusBadge({ status }) {
  const m = META[status] || META[STATUS.LEARNING];
  return (
    <span className={`badge badge-${m.cls}`}>
      <span aria-hidden="true">{m.icon}</span> {status}
    </span>
  );
}
