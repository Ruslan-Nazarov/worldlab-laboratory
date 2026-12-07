import React from 'react';
import { EPISTEMIC_CATALOG, type EpistemicStatus } from '../core-model/epistemic';

interface EpistemicBadgeProps {
  status: EpistemicStatus;
  compact?: boolean;
}

export const EpistemicBadge: React.FC<EpistemicBadgeProps> = ({ status, compact }) => {
  const meta = EPISTEMIC_CATALOG[status];
  return (
    <span
      className="wl-badge"
      title={`${meta.label}: ${meta.description} (${meta.warning})`}
      style={{
        backgroundColor: `${meta.badgeColor}1f`,
        color: meta.badgeColor,
        border: `1px solid ${meta.badgeColor}55`,
      }}
    >
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
};
