'use client';

import { useMotion } from '@designed/animations';
import { useRef } from 'react';
import type { AnimationInput } from '@designed/schema';
import { cx } from '../cx';

import s from './ComparisonTable.module.scss';

export interface ComparisonPlan {
  name: string;
  price?: string;
  highlight?: boolean;
}

export interface ComparisonFeature {
  label: string;
  /** One value per plan, in the same order ('✓', '✗', '2 GB'…). */
  values: string[];
}

export interface ComparisonTableProps {
  id?: string;
  plans: ComparisonPlan[];
  features: ComparisonFeature[];
  animation?: AnimationInput;
  className?: string;
}

/**
 * Plan comparison table: feature rows × plan columns as a real <table>
 * (screen readers announce headers per cell). Cells are free text, so
 * '✓'/'✗' get semantic colors and missing values render as '—'.
 */
export function ComparisonTable({
  id,
  plans,
  features,
  animation,
  className,
}: ComparisonTableProps) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotion(animation, ref);

  return (
    <div
      id={id}
      ref={ref}
      className={cx(s.wrap, motion.className, className)}
      data-hover={motion.hoverType}
      style={motion.style}
    >
      <div className={s.scroller}>
        <table className={s.table}>
          <caption className={s.srOnly}>Comparativa de planes</caption>
          <thead>
            <tr>
              <th scope="col" className={s.headFeature}>
                <span className={s.srOnly}>Función</span>
              </th>
              {plans.map((plan) => (
                <th
                  key={plan.name}
                  scope="col"
                  className={cx(s.headPlan, plan.highlight && s.headHighlight)}
                >
                  <span className={s.planName}>{plan.name}</span>
                  {plan.price && <span className={s.planPrice}>{plan.price}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {features.map((feature) => (
              <tr key={feature.label}>
                <th scope="row" className={s.rowLabel}>
                  {feature.label}
                </th>
                {plans.map((plan, index) => {
                  const value = feature.values[index] ?? '—';
                  const tone = value === '✓' ? 'yes' : value === '✗' ? 'no' : undefined;
                  return (
                    <td
                      key={plan.name}
                      className={cx(s.cell, plan.highlight && s.cellHighlight, tone && s[tone])}
                    >
                      {value}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
