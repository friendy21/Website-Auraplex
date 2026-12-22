import { useTranslations } from 'next-intl';

type Props = {
  family: string;
  hasModel: boolean;
};

/**
 * MachineQuickSpec — a scannable "at a glance" strip for the product-detail
 * page. The audit flagged that detail pages collapse into a thin template with
 * no scannable facts. The catalogue carries no real throughput/price/dimension
 * numbers (and we never invent them), so this surfaces the facts that ARE
 * true for every machine — family, origin, lead-time policy, support model,
 * and whether an interactive 3D model exists — in a quick, honest grid.
 * (Photo counts are internal housekeeping, not a customer fact, so they are
 * not shown here.)
 */
export function MachineQuickSpec({ family, hasModel }: Props) {
  const t = useTranslations('products.detail.quickSpec');
  const cells: { k: string; v: string }[] = [
    { k: t('family'), v: family },
    { k: t('origin'), v: t('originValue') },
    { k: t('leadTime'), v: t('leadTimeValue') },
    { k: t('support'), v: t('supportValue') },
    // Only worth a cell when there really is an interactive model to open.
    ...(hasModel ? [{ k: t('model'), v: t('modelInteractive') }] : []),
  ];

  return (
    <dl className="mt-10 grid grid-cols-2 gap-px [&>div:last-child:nth-child(odd)]:col-span-2 bg-[color:var(--color-neutral-700)] border border-[color:var(--color-neutral-700)]">
      {cells.map((c) => (
        <div key={c.k} className="bg-[color:var(--color-ink)] px-4 py-4">
          <dt className="font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)]">
            {c.k}
          </dt>
          <dd className="mt-1.5 font-display text-sm md:text-base tracking-tight text-[color:var(--color-paper)] leading-snug">
            {c.v}
          </dd>
        </div>
      ))}
    </dl>
  );
}
