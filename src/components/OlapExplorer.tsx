import React, { useMemo, useState } from 'react';
import { StaffOrderRow, formatPeso } from '../data/catalog';

type DimId = 'time' | 'shop' | 'payment' | 'fulfillment' | 'status';
type MeasureId = 'revenue' | 'orders' | 'aov' | 'items';

interface Member {
  key: string;
  label: string;
}

interface Fact {
  dayKey: string;
  chains: Record<DimId, Member[]>;
  revenue: number;
  items: number;
}

interface Agg {
  revenue: number;
  orders: number;
  items: number;
}

interface DiceState {
  level: number;
  keys: string[];
}

const DIMENSIONS: Record<DimId, { label: string; icon: string; levels: string[] }> = {
  time: { label: 'Time', icon: 'calendar_month', levels: ['Year', 'Quarter', 'Month', 'Day'] },
  shop: { label: 'Shop', icon: 'storefront', levels: ['Shop', 'Order items'] },
  payment: { label: 'Payment', icon: 'payments', levels: ['Payment type', 'Payment method'] },
  fulfillment: { label: 'Fulfillment', icon: 'local_shipping', levels: ['Fulfillment'] },
  status: { label: 'Status', icon: 'flag', levels: ['Status'] },
};

const DIM_ORDER: DimId[] = ['time', 'shop', 'payment', 'fulfillment', 'status'];

const MEASURES: Array<{ id: MeasureId; label: string; format: (value: number) => string }> = [
  { id: 'revenue', label: 'Order value', format: (v) => formatPeso(v) },
  { id: 'orders', label: 'Orders', format: (v) => v.toLocaleString('en-PH') },
  { id: 'aov', label: 'Avg. order', format: (v) => formatPeso(v) },
  { id: 'items', label: 'Items', format: (v) => v.toLocaleString('en-PH') },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PAYMENT_LABELS: Record<string, string> = { gcash: 'GCash', maya: 'Maya', bank: 'Bank transfer', card: 'Card', cash: 'Cash' };
const MAX_COLUMNS = 9;
const OTHER_KEY = '__other';
const ALL_KEY = '__all';

const defaultRowLevel = (dim: DimId) => (dim === 'time' ? 2 : 0);
const defaultColLevel = (dim: DimId) => (dim === 'time' ? 1 : 0);

const manilaDateParts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

function timeChain(order: StaffOrderRow): Member[] {
  const raw = order.createdAt || order.dateLabel;
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) {
    const unknown = { key: 'unknown', label: 'Unknown date' };
    return [unknown, unknown, unknown, unknown];
  }
  const parts = manilaDateParts.formatToParts(date);
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const y = pick('year');
  const m = pick('month');
  const d = pick('day');
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  const q = Math.ceil(m / 3);
  return [
    { key: `${y}`, label: `${y}` },
    { key: `${y}-Q${q}`, label: `Q${q} ${y}` },
    { key: `${y}-${mm}`, label: `${MONTHS[m - 1]} ${y}` },
    { key: `${y}-${mm}-${dd}`, label: `${MONTHS[m - 1]} ${d}, ${y}` },
  ];
}

function toFact(order: StaffOrderRow): Fact {
  const item = order.jobItems.trim().slice(0, 60) || 'Unspecified';
  const method = order.paymentMethod;
  const type = !method ? 'Unknown' : method === 'cash' ? 'Cash' : 'Digital';
  const time = timeChain(order);
  return {
    dayKey: time[3].key,
    revenue: Number(order.total) || 0,
    items: Number(order.itemCount) || 0,
    chains: {
      time,
      shop: [
        { key: order.shop, label: order.shop },
        { key: `${order.shop}::${item}`, label: item },
      ],
      payment: [
        { key: type, label: type },
        { key: `${type}::${method || 'unknown'}`, label: method ? PAYMENT_LABELS[method] || method : 'Unknown' },
      ],
      fulfillment: [
        order.fulfillment === 'delivery'
          ? { key: 'delivery', label: 'Delivery' }
          : order.fulfillment === 'pickup'
            ? { key: 'pickup', label: 'Pickup' }
            : { key: 'unknown', label: 'Unknown' },
      ],
      status: [{ key: order.status, label: order.status }],
    },
  };
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad2 = (n: number) => String(n).padStart(2, '0');

function manilaToday(): { y: number; m: number; d: number } {
  const parts = manilaDateParts.formatToParts(new Date());
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { y: pick('year'), m: pick('month'), d: pick('day') };
}

function dayLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

function compactNumber(value: number): string {
  if (value >= 10000) return `${Math.round(value / 1000)}k`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return `${Math.round(value)}`;
}

const emptyAgg = (): Agg => ({ revenue: 0, orders: 0, items: 0 });
const addTo = (agg: Agg, fact: Fact) => {
  agg.revenue += fact.revenue;
  agg.orders += 1;
  agg.items += fact.items;
};
const mergeAgg = (target: Agg, source: Agg) => {
  target.revenue += source.revenue;
  target.orders += source.orders;
  target.items += source.items;
};
const measureValue = (agg: Agg, measure: MeasureId): number => {
  if (measure === 'revenue') return agg.revenue;
  if (measure === 'orders') return agg.orders;
  if (measure === 'items') return agg.items;
  return agg.orders > 0 ? agg.revenue / agg.orders : 0;
};

const selectClass =
  'rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary';
const pillButton =
  'inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded-full border font-label text-label-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const pillOutline = `${pillButton} border-light-primary text-light-primary hover:bg-light-surface-container-low`;

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <span className="material-symbols-outlined" style={{ fontSize: size }} aria-hidden="true">
      {name}
    </span>
  );
}

interface OlapExplorerProps {
  orders: StaffOrderRow[];
}

export const OlapExplorer: React.FC<OlapExplorerProps> = ({ orders }) => {
  const [measure, setMeasure] = useState<MeasureId>('revenue');

  // Pivot axes + hierarchy position
  const [rowDim, setRowDim] = useState<DimId>('time');
  const [rowLevel, setRowLevel] = useState(defaultRowLevel('time'));
  const [rowPath, setRowPath] = useState<Member[]>([]);
  const [colDim, setColDim] = useState<DimId | 'none'>('shop');
  const [colLevel, setColLevel] = useState(defaultColLevel('shop'));

  // Slice (one dimension, one member) and dice (several dimensions, several members)
  const [panel, setPanel] = useState<'slice' | 'dice' | null>(null);
  const [sliceDim, setSliceDim] = useState<DimId>('status');
  const [sliceLevel, setSliceLevel] = useState(0);
  const [sliceKey, setSliceKey] = useState('Completed');
  const [dice, setDice] = useState<Partial<Record<DimId, DiceState>>>({});

  // Calendar: month shown (null = month of the latest order) and the selected dates
  const [showCalendar, setShowCalendar] = useState(true);
  const [calMonth, setCalMonth] = useState<{ y: number; m: number } | null>(null);
  const [range, setRange] = useState<{ from: string; to: string | null } | null>(null);

  const facts = useMemo(() => orders.map(toFact), [orders]);

  const membersFor = (dim: DimId, level: number): Member[] => {
    const seen = new Map<string, string>();
    facts.forEach((fact) => {
      const member = fact.chains[dim][level];
      if (member) seen.set(member.key, member.label);
    });
    const list = [...seen.entries()].map(([key, label]) => ({ key, label }));
    return dim === 'time' ? list.sort((a, b) => a.key.localeCompare(b.key)) : list.sort((a, b) => a.label.localeCompare(b.label));
  };

  const sliceMembers = useMemo(() => membersFor(sliceDim, sliceLevel), [facts, sliceDim, sliceLevel]);
  const activeSlice = useMemo(() => {
    if (!sliceKey) return null;
    const found = sliceMembers.find((m) => m.key === sliceKey);
    return found ? { dim: sliceDim, level: sliceLevel, key: sliceKey, label: found.label } : null;
  }, [sliceKey, sliceMembers, sliceDim, sliceLevel]);

  const rowLevels = DIMENSIONS[rowDim].levels;
  const colLevels = colDim === 'none' ? [] : DIMENSIONS[colDim].levels;
  const canRollUp = rowLevel > 0;
  const canDrillDown = rowLevel < rowLevels.length - 1;
  const diceCount = Object.values(dice).filter((d) => d && d.keys.length > 0).length;
  const measureDef = MEASURES.find((m) => m.id === measure)!;

  // Slice + dice only: this is what the calendar shows, so you can still see days outside the selected dates.
  const baseFiltered = useMemo(
    () =>
      facts.filter((fact) => {
        if (activeSlice && fact.chains[activeSlice.dim][activeSlice.level]?.key !== activeSlice.key) return false;
        for (const dim of DIM_ORDER) {
          const d = dice[dim];
          if (d && d.keys.length > 0 && !d.keys.includes(fact.chains[dim][d.level]?.key)) return false;
        }
        return true;
      }),
    [facts, activeSlice, dice]
  );

  // Everything the pivot table shows: slice + dice + selected dates + drill path.
  const filtered = useMemo(
    () =>
      baseFiltered.filter((fact) => {
        if (range && (fact.dayKey < range.from || fact.dayKey > (range.to ?? range.from))) return false;
        for (let i = 0; i < rowPath.length; i += 1) {
          if (fact.chains[rowDim][i]?.key !== rowPath[i].key) return false;
        }
        return true;
      }),
    [baseFiltered, range, rowPath, rowDim]
  );

  const calendar = useMemo(() => {
    const latestDay = facts.reduce((acc, fact) => (fact.dayKey !== 'unknown' && fact.dayKey > acc ? fact.dayKey : acc), '');
    const auto = latestDay ? { y: Number(latestDay.slice(0, 4)), m: Number(latestDay.slice(5, 7)) } : manilaToday();
    const month = calMonth || auto;
    const prefix = `${month.y}-${pad2(month.m)}-`;

    const perDay = new Map<string, Agg>();
    const total = emptyAgg();
    baseFiltered.forEach((fact) => {
      if (!fact.dayKey.startsWith(prefix)) return;
      const agg = perDay.get(fact.dayKey) || emptyAgg();
      addTo(agg, fact);
      perDay.set(fact.dayKey, agg);
      addTo(total, fact);
    });

    const firstWeekday = new Date(Date.UTC(month.y, month.m - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(month.y, month.m, 0)).getUTCDate();
    let max = 0;
    perDay.forEach((agg) => { max = Math.max(max, measureValue(agg, measure)); });
    const today = manilaToday();
    return { month, prefix, perDay, total, firstWeekday, daysInMonth, max, todayKey: `${today.y}-${pad2(today.m)}-${pad2(today.d)}` };
  }, [facts, baseFiltered, calMonth, measure]);

  const pivot = useMemo(() => {
    interface RowEntry { member: Member; chain: Member[]; cells: Map<string, Agg>; total: Agg }
    const rows = new Map<string, RowEntry>();
    const colTotals = new Map<string, { member: Member; total: Agg }>();
    const grand = emptyAgg();

    filtered.forEach((fact) => {
      const rowMember = fact.chains[rowDim][rowLevel];
      if (!rowMember) return;
      const colMember: Member =
        colDim === 'none' ? { key: ALL_KEY, label: measureDef.label } : fact.chains[colDim][colLevel] || { key: 'unknown', label: 'Unknown' };

      let row = rows.get(rowMember.key);
      if (!row) {
        row = { member: rowMember, chain: fact.chains[rowDim], cells: new Map(), total: emptyAgg() };
        rows.set(rowMember.key, row);
      }
      const cell = row.cells.get(colMember.key) || emptyAgg();
      addTo(cell, fact);
      row.cells.set(colMember.key, cell);
      addTo(row.total, fact);

      const col = colTotals.get(colMember.key) || { member: colMember, total: emptyAgg() };
      addTo(col.total, fact);
      colTotals.set(colMember.key, col);
      addTo(grand, fact);
    });

    // Columns: chronological for Time, otherwise largest first. Fold the long tail into "Other".
    let columns = [...colTotals.values()];
    const byValue = (a: { total: Agg }, b: { total: Agg }) => measureValue(b.total, measure) - measureValue(a.total, measure);
    if (colDim === 'time') columns.sort((a, b) => a.member.key.localeCompare(b.member.key));
    else columns.sort(byValue);

    let foldedKeys = new Set<string>();
    if (columns.length > MAX_COLUMNS) {
      const keep = new Set([...columns].sort(byValue).slice(0, MAX_COLUMNS - 1).map((c) => c.member.key));
      foldedKeys = new Set(columns.filter((c) => !keep.has(c.member.key)).map((c) => c.member.key));
      const other = { member: { key: OTHER_KEY, label: 'Other' }, total: emptyAgg() };
      columns.filter((c) => foldedKeys.has(c.member.key)).forEach((c) => mergeAgg(other.total, c.total));
      columns = [...columns.filter((c) => keep.has(c.member.key)), other];
    }

    const rowList = [...rows.values()].map((row) => {
      if (foldedKeys.size === 0) return row;
      const cells = new Map<string, Agg>();
      const other = emptyAgg();
      row.cells.forEach((agg, key) => {
        if (foldedKeys.has(key)) mergeAgg(other, agg);
        else cells.set(key, agg);
      });
      if (other.orders > 0) cells.set(OTHER_KEY, other);
      return { ...row, cells };
    });
    if (rowDim === 'time') rowList.sort((a, b) => a.member.key.localeCompare(b.member.key));
    else rowList.sort((a, b) => measureValue(b.total, measure) - measureValue(a.total, measure));

    let max = 0;
    rowList.forEach((row) => row.cells.forEach((agg) => { max = Math.max(max, measureValue(agg, measure)); }));
    return { rows: rowList, columns, grand, max };
  }, [filtered, rowDim, rowLevel, colDim, colLevel, measure, measureDef.label]);

  // ---- OLAP operations ----------------------------------------------------

  const rollUp = () => {
    if (!canRollUp) return;
    setRowLevel(rowLevel - 1);
    setRowPath((path) => path.slice(0, rowLevel - 1));
  };

  const drillDown = (chain?: Member[]) => {
    if (!canDrillDown) return;
    // Drilling into a member keeps its whole ancestry as the filter path.
    if (chain) setRowPath(chain.slice(0, rowLevel + 1));
    setRowLevel(rowLevel + 1);
  };

  const jumpToCrumb = (index: number) => {
    // index -1 = top of the hierarchy
    setRowLevel(index + 1);
    setRowPath((path) => path.slice(0, index + 1));
  };

  const pivotAxes = () => {
    if (colDim === 'none') return;
    const nextRow = colDim;
    const nextRowLevel = colLevel;
    setColDim(rowDim);
    setColLevel(rowLevel);
    setRowDim(nextRow);
    setRowLevel(nextRowLevel);
    setRowPath([]);
  };

  const changeRowDim = (dim: DimId) => {
    if (dim === colDim) {
      setColDim('none');
    }
    setRowDim(dim);
    setRowLevel(defaultRowLevel(dim));
    setRowPath([]);
  };

  const changeColDim = (value: string) => {
    if (value === 'none') {
      setColDim('none');
      return;
    }
    const dim = value as DimId;
    if (dim === rowDim) return;
    setColDim(dim);
    setColLevel(defaultColLevel(dim));
  };

  const changeSliceDim = (dim: DimId) => {
    setSliceDim(dim);
    setSliceLevel(0);
    setSliceKey('');
  };

  const toggleDiceMember = (dim: DimId, key: string) => {
    setDice((current) => {
      const existing = current[dim] || { level: 0, keys: [] };
      const keys = existing.keys.includes(key) ? existing.keys.filter((k) => k !== key) : [...existing.keys, key];
      return { ...current, [dim]: { ...existing, keys } };
    });
  };

  const changeDiceLevel = (dim: DimId, level: number) => {
    setDice((current) => ({ ...current, [dim]: { level, keys: [] } }));
  };

  const shiftMonth = (delta: number) => {
    const { y, m } = calendar.month;
    const index = y * 12 + (m - 1) + delta;
    setCalMonth({ y: Math.floor(index / 12), m: (index % 12) + 1 });
  };

  // First click picks a day, second click completes a range, third click starts over.
  const pickDay = (key: string) => {
    setRange((current) => {
      if (!current || current.to !== null) return { from: key, to: null };
      if (key === current.from) return current;
      return key < current.from ? { from: key, to: current.from } : { from: current.from, to: key };
    });
  };

  const resetView = () => {
    setRange(null);
    setCalMonth(null);
    setShowCalendar(true);
    setMeasure('revenue');
    setRowDim('time');
    setRowLevel(defaultRowLevel('time'));
    setRowPath([]);
    setColDim('shop');
    setColLevel(defaultColLevel('shop'));
    setSliceDim('status');
    setSliceLevel(0);
    setSliceKey('Completed');
    setDice({});
    setPanel(null);
  };

  // ---- Render --------------------------------------------------------------

  const hasColumnTotal = colDim !== 'none';
  const diceChips = DIM_ORDER.flatMap((dim) => {
    const d = dice[dim];
    if (!d || d.keys.length === 0) return [];
    const labels = membersFor(dim, d.level).filter((m) => d.keys.includes(m.key)).map((m) => m.label);
    return [{ dim, text: `${DIMENSIONS[dim].label}: ${labels.join(', ')}` }];
  });

  return (
    <section
      id="analytics"
      aria-labelledby="olap-heading"
      className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div>
          <h2 id="olap-heading" className="font-title text-title-lg text-light-on-surface">
            Sales Analytics
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Explore orders by time, shop, payment and more. Roll up, drill down, slice, dice and pivot.
          </p>
        </div>
        <div role="group" aria-label="Measure" className="inline-flex p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant">
          {MEASURES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={measure === m.id}
              onClick={() => setMeasure(m.id)}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                measure === m.id ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Axes + operations */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-gutter-md items-end">
        <div className="flex flex-col gap-gutter-sm">
          <label htmlFor="olap-row-dim" className="font-label text-label-sm text-light-on-surface-variant">
            Rows
          </label>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select id="olap-row-dim" value={rowDim} onChange={(e) => changeRowDim(e.target.value as DimId)} className={selectClass}>
              {DIM_ORDER.map((dim) => (
                <option key={dim} value={dim}>{DIMENSIONS[dim].label}</option>
              ))}
            </select>
            <button type="button" onClick={rollUp} disabled={!canRollUp} title="Roll up: summarize at a higher level" className={pillOutline}>
              <Icon name="unfold_less" />
              <span>Roll up</span>
            </button>
            <button type="button" onClick={() => drillDown()} disabled={!canDrillDown} title="Drill down: show more detail" className={pillOutline}>
              <Icon name="unfold_more" />
              <span>Drill down</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={pivotAxes}
          disabled={colDim === 'none'}
          title="Pivot: swap rows and columns"
          className={`${pillButton} border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low justify-self-start lg:justify-self-center`}
        >
          <Icon name="swap_horiz" />
          <span>Pivot</span>
        </button>

        <div className="flex flex-col gap-gutter-sm">
          <label htmlFor="olap-col-dim" className="font-label text-label-sm text-light-on-surface-variant">
            Columns
          </label>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select id="olap-col-dim" value={colDim} onChange={(e) => changeColDim(e.target.value)} className={selectClass}>
              <option value="none">None</option>
              {DIM_ORDER.filter((dim) => dim !== rowDim).map((dim) => (
                <option key={dim} value={dim}>{DIMENSIONS[dim].label}</option>
              ))}
            </select>
            {colLevels.length > 1 && (
              <select
                aria-label="Column level"
                value={colLevel}
                onChange={(e) => setColLevel(Number(e.target.value))}
                className={selectClass}
              >
                {colLevels.map((name, index) => (
                  <option key={name} value={index}>{name}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-gutter-sm">
        <button
          type="button"
          aria-expanded={panel === 'slice'}
          onClick={() => setPanel(panel === 'slice' ? null : 'slice')}
          title="Slice: fix one dimension to a single value"
          className={`${pillButton} ${panel === 'slice' ? 'bg-light-secondary-container border-light-secondary-container text-light-primary' : 'border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'}`}
        >
          <Icon name="filter_alt" />
          <span>Slice{activeSlice ? ' (1)' : ''}</span>
        </button>
        <button
          type="button"
          aria-expanded={panel === 'dice'}
          onClick={() => setPanel(panel === 'dice' ? null : 'dice')}
          title="Dice: choose several values across several dimensions"
          className={`${pillButton} ${panel === 'dice' ? 'bg-light-secondary-container border-light-secondary-container text-light-primary' : 'border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'}`}
        >
          <Icon name="grid_view" />
          <span>Dice{diceCount > 0 ? ` (${diceCount})` : ''}</span>
        </button>
        <button
          type="button"
          aria-expanded={showCalendar}
          onClick={() => setShowCalendar((v) => !v)}
          title="Calendar: pick a date or date range"
          className={`${pillButton} ${showCalendar ? 'bg-light-secondary-container border-light-secondary-container text-light-primary' : 'border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'}`}
        >
          <Icon name="calendar_month" />
          <span>Calendar{range ? ' (1)' : ''}</span>
        </button>
        <button type="button" onClick={resetView} className={`${pillButton} border-transparent text-light-on-surface-variant hover:text-light-on-surface`}>
          <Icon name="restart_alt" />
          <span>Reset view</span>
        </button>
      </div>

      {panel === 'slice' && (
        <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            A slice fixes one dimension to a single value, for example only Completed orders.
          </p>
          <div className="flex flex-wrap items-end gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="olap-slice-dim" className="font-label text-label-sm text-light-on-surface">Dimension</label>
              <select id="olap-slice-dim" value={sliceDim} onChange={(e) => changeSliceDim(e.target.value as DimId)} className={selectClass}>
                {DIM_ORDER.map((dim) => (
                  <option key={dim} value={dim}>{DIMENSIONS[dim].label}</option>
                ))}
              </select>
            </div>
            {DIMENSIONS[sliceDim].levels.length > 1 && (
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="olap-slice-level" className="font-label text-label-sm text-light-on-surface">Level</label>
                <select
                  id="olap-slice-level"
                  value={sliceLevel}
                  onChange={(e) => { setSliceLevel(Number(e.target.value)); setSliceKey(''); }}
                  className={selectClass}
                >
                  {DIMENSIONS[sliceDim].levels.map((name, index) => (
                    <option key={name} value={index}>{name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="olap-slice-member" className="font-label text-label-sm text-light-on-surface">Value</label>
              <select id="olap-slice-member" value={sliceKey} onChange={(e) => setSliceKey(e.target.value)} className={selectClass}>
                <option value="">No slice (all values)</option>
                {sliceMembers.map((m) => (
                  <option key={m.key} value={m.key}>{m.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {panel === 'dice' && (
        <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            A dice keeps only the values you tick, across as many dimensions as you like. Leave a group empty to keep everything.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
            {DIM_ORDER.map((dim) => {
              const state = dice[dim] || { level: 0, keys: [] };
              const options = membersFor(dim, state.level);
              return (
                <fieldset key={dim} className="rounded-lg bg-light-surface border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm min-w-0">
                  <legend className="px-1 font-label text-label-md text-light-on-surface flex items-center gap-gutter-sm">
                    <Icon name={DIMENSIONS[dim].icon} size={16} />
                    {DIMENSIONS[dim].label}
                  </legend>
                  {DIMENSIONS[dim].levels.length > 1 && (
                    <select
                      aria-label={`${DIMENSIONS[dim].label} level`}
                      value={state.level}
                      onChange={(e) => changeDiceLevel(dim, Number(e.target.value))}
                      className={selectClass}
                    >
                      {DIMENSIONS[dim].levels.map((name, index) => (
                        <option key={name} value={index}>{name}</option>
                      ))}
                    </select>
                  )}
                  <div className="max-h-36 overflow-y-auto flex flex-col gap-gutter-sm pr-1">
                    {options.length === 0 && (
                      <span className="font-body text-body-sm text-light-on-surface-variant">No data yet</span>
                    )}
                    {options.map((m) => (
                      <label key={m.key} className="flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface cursor-pointer">
                        <input
                          type="checkbox"
                          checked={state.keys.includes(m.key)}
                          onChange={() => toggleDiceMember(dim, m.key)}
                          className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                        />
                        <span className="truncate">{m.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </div>
      )}

      {(activeSlice || diceChips.length > 0 || range) && (
        <div className="flex flex-wrap items-center gap-gutter-sm" aria-label="Active filters">
          {activeSlice && (
            <span className="inline-flex items-center gap-gutter-sm pl-3 pr-1.5 py-1 rounded-full bg-light-secondary-container text-light-primary font-label text-label-sm">
              Slice · {DIMENSIONS[activeSlice.dim].label}: {activeSlice.label}
              <button type="button" aria-label="Remove slice" onClick={() => setSliceKey('')} className="rounded-full hover:bg-light-surface/60 cursor-pointer inline-flex">
                <Icon name="close" size={16} />
              </button>
            </span>
          )}
          {range && (
            <span className="inline-flex items-center gap-gutter-sm pl-3 pr-1.5 py-1 rounded-full bg-accent-orange-container text-on-accent-orange-container font-label text-label-sm">
              Dates · {range.to && range.to !== range.from ? `${dayLabel(range.from)} – ${dayLabel(range.to)}` : dayLabel(range.from)}
              <button type="button" aria-label="Clear selected dates" onClick={() => setRange(null)} className="rounded-full hover:bg-light-surface/60 cursor-pointer inline-flex">
                <Icon name="close" size={16} />
              </button>
            </span>
          )}
          {diceChips.map((chip) => (
            <span key={chip.dim} className="inline-flex items-center gap-gutter-sm pl-3 pr-1.5 py-1 rounded-full bg-accent-teal-container text-on-accent-teal-container font-label text-label-sm">
              Dice · {chip.text}
              <button
                type="button"
                aria-label={`Clear ${DIMENSIONS[chip.dim].label} dice`}
                onClick={() => setDice((current) => ({ ...current, [chip.dim]: { level: current[chip.dim]?.level ?? 0, keys: [] } }))}
                className="rounded-full hover:bg-light-surface/60 cursor-pointer inline-flex"
              >
                <Icon name="close" size={16} />
              </button>
            </span>
          ))}
        </div>
      )}

      {showCalendar && (
        <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-xs">
              <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)} className="p-1.5 rounded-full text-light-on-surface hover:bg-light-surface cursor-pointer inline-flex">
                <Icon name="chevron_left" size={22} />
              </button>
              <h3 className="font-title text-title-md text-light-on-surface min-w-[10rem] text-center" aria-live="polite">
                {MONTH_NAMES[calendar.month.m - 1]} {calendar.month.y}
              </h3>
              <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)} className="p-1.5 rounded-full text-light-on-surface hover:bg-light-surface cursor-pointer inline-flex">
                <Icon name="chevron_right" size={22} />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                {measureDef.label} this month: <span className="text-light-primary">{measureDef.format(measureValue(calendar.total, measure))}</span>
                {' · '}
                {calendar.total.orders.toLocaleString('en-PH')} {calendar.total.orders === 1 ? 'order' : 'orders'}
              </span>
              <button type="button" onClick={() => setCalMonth(null)} className={pillOutline}>
                Latest month
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-gutter-sm" role="group" aria-label={`Calendar for ${MONTH_NAMES[calendar.month.m - 1]} ${calendar.month.y}`}>
            {WEEKDAYS.map((day) => (
              <span key={day} className="text-center font-label text-label-sm text-light-on-surface-variant py-1">{day}</span>
            ))}
            {Array.from({ length: calendar.firstWeekday }, (_, i) => (
              <span key={`blank-${i}`} aria-hidden="true" />
            ))}
            {Array.from({ length: calendar.daysInMonth }, (_, i) => {
              const day = i + 1;
              const key = `${calendar.prefix}${pad2(day)}`;
              const agg = calendar.perDay.get(key);
              const value = agg ? measureValue(agg, measure) : 0;
              const intensity = calendar.max > 0 ? value / calendar.max : 0;
              const rangeEnd = range ? range.to ?? range.from : null;
              const isEdge = !!range && (key === range.from || key === rangeEnd);
              const inRange = !!range && rangeEnd !== null && key >= range.from && key <= rangeEnd;
              const isToday = key === calendar.todayKey;
              const money = measure === 'revenue' || measure === 'aov';
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={inRange}
                  aria-label={`${dayLabel(key)}: ${agg ? `${measureDef.format(value)}, ${agg.orders} ${agg.orders === 1 ? 'order' : 'orders'}` : 'no orders'}`}
                  onClick={() => pickDay(key)}
                  className={`relative min-h-[3.5rem] rounded-md border p-1.5 text-left overflow-hidden transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-light-primary ${
                    isEdge
                      ? 'border-light-primary ring-2 ring-light-primary bg-light-surface'
                      : inRange
                        ? 'border-light-primary bg-light-secondary-container'
                        : 'border-light-outline-variant bg-light-surface hover:border-light-primary'
                  }`}
                >
                  {agg && <span aria-hidden="true" className="absolute inset-0 bg-light-primary pointer-events-none" style={{ opacity: intensity * 0.2 }} />}
                  <span className="relative flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface">
                    {day}
                    {isToday && <span aria-hidden="true" className="inline-block w-1.5 h-1.5 rounded-full bg-accent-orange" />}
                  </span>
                  {agg && (
                    <span className="relative block mt-1 font-label text-label-sm text-light-primary tabular-nums truncate">
                      {money ? '₱' : ''}{compactNumber(value)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Shading shows {measureDef.label.toLowerCase()} per day. Click a day to filter the table to it, then click another day to select a range.
          </p>
        </div>
      )}

      {/* Breadcrumb for the row hierarchy */}
      <nav aria-label="Row hierarchy" className="flex flex-wrap items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant">
        <button type="button" onClick={() => jumpToCrumb(-1)} className="hover:text-light-primary hover:underline cursor-pointer">
          All {DIMENSIONS[rowDim].label.toLowerCase()}
        </button>
        {rowPath.map((member, index) => (
          <React.Fragment key={member.key}>
            <Icon name="chevron_right" size={16} />
            <button type="button" onClick={() => jumpToCrumb(index)} className="hover:text-light-primary hover:underline cursor-pointer">
              {member.label}
            </button>
          </React.Fragment>
        ))}
        <Icon name="chevron_right" size={16} />
        <span className="text-light-primary" aria-current="location">By {rowLevels[rowLevel].toLowerCase()}</span>
      </nav>

      {pivot.rows.length === 0 ? (
        <div role="status" className="rounded-lg border border-dashed border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <p className="font-body text-body-md text-light-on-surface-variant">
            No orders match this view yet.
          </p>
          {activeSlice && (
            <button type="button" onClick={() => setSliceKey('')} className={pillOutline}>
              Clear the {DIMENSIONS[activeSlice.dim].label.toLowerCase()} slice
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="font-label text-label-md text-light-on-surface-variant tabular-nums">
            {measureDef.label}: <span className="text-light-primary">{measureDef.format(measureValue(pivot.grand, measure))}</span>
            {' · '}
            {pivot.grand.orders.toLocaleString('en-PH')} {pivot.grand.orders === 1 ? 'order' : 'orders'}
          </p>
          <div className="overflow-x-auto rounded-lg border border-light-outline-variant">
            <table className="w-full text-left border-collapse">
              <caption className="sr-only">
                {measureDef.label} by {DIMENSIONS[rowDim].label.toLowerCase()}
                {colDim !== 'none' ? ` and ${DIMENSIONS[colDim].label.toLowerCase()}` : ''}
              </caption>
              <thead>
                <tr className="bg-light-surface-container-low">
                  <th scope="col" className="px-5 py-3 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    {rowLevels[rowLevel]}
                  </th>
                  {pivot.columns.map((col) => (
                    <th key={col.member.key} scope="col" className="px-5 py-3 font-label text-label-sm text-light-on-surface-variant text-right whitespace-nowrap">
                      {col.member.label}
                    </th>
                  ))}
                  {hasColumnTotal && (
                    <th scope="col" className="px-5 py-3 font-label text-label-sm text-light-on-surface text-right whitespace-nowrap">
                      Total
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {pivot.rows.map((row) => (
                  <tr key={row.member.key} className="border-t border-light-outline-variant">
                    <th scope="row" className="px-5 py-4 font-body text-body-sm text-light-on-surface font-normal">
                      {canDrillDown ? (
                        <button
                          type="button"
                          onClick={() => drillDown(row.chain)}
                          aria-label={`Drill down into ${row.member.label}`}
                          title="Drill down into this value"
                          className="inline-flex items-center gap-gutter-xs text-light-primary hover:underline text-left cursor-pointer"
                        >
                          <Icon name="unfold_more" size={16} />
                          {row.member.label}
                        </button>
                      ) : (
                        row.member.label
                      )}
                    </th>
                    {pivot.columns.map((col) => {
                      const agg = row.cells.get(col.member.key);
                      const value = agg ? measureValue(agg, measure) : 0;
                      const intensity = pivot.max > 0 ? value / pivot.max : 0;
                      return (
                        <td key={col.member.key} className="relative px-5 py-4 text-right font-body text-body-sm text-light-on-surface tabular-nums">
                          {agg ? (
                            <>
                              <span aria-hidden="true" className="absolute inset-0 bg-light-primary pointer-events-none" style={{ opacity: intensity * 0.16 }} />
                              <span className="relative">{measureDef.format(value)}</span>
                            </>
                          ) : (
                            <span className="text-light-outline" aria-label="No orders">—</span>
                          )}
                        </td>
                      );
                    })}
                    {hasColumnTotal && (
                      <td className="px-5 py-4 text-right font-label text-label-md text-light-on-surface tabular-nums">
                        {measureDef.format(measureValue(row.total, measure))}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {hasColumnTotal && (
                <tfoot>
                  <tr className="border-t-2 border-light-outline-variant bg-light-surface-container-low">
                    <th scope="row" className="px-5 py-3 font-label text-label-md text-light-on-surface">Total</th>
                    {pivot.columns.map((col) => (
                      <td key={col.member.key} className="px-5 py-3 text-right font-label text-label-md text-light-on-surface tabular-nums">
                        {measureDef.format(measureValue(col.total, measure))}
                      </td>
                    ))}
                    <td className="px-5 py-3 text-right font-label text-label-md text-light-primary tabular-nums">
                      {measureDef.format(measureValue(pivot.grand, measure))}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </>
      )}
    </section>
  );
};
