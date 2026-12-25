import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { spacing, useTheme } from '@/theme';

import { Card, Row, Txt } from './ui';

export interface DayPoint {
  /** "2027-01-31" */
  day: string;
  value: number;
}

const shortDay = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** The last `days` days with zeros for the days without data, so the time axis has no gaps. */
export function fillDays(points: DayPoint[], days: number): DayPoint[] {
  const known = new Map(points.map((p) => [p.day.slice(0, 10), Number(p.value)]));
  const result: DayPoint[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    result.push({ day, value: known.get(day) ?? 0 });
  }
  return result;
}

/** Longer periods as weeks: ninety thin columns are unreadable on a phone. */
function toBuckets(points: DayPoint[]): { label: string; value: number }[] {
  if (points.length <= 31) return points.map((p) => ({ label: shortDay(p.day), value: p.value }));
  const buckets: { label: string; value: number }[] = [];
  for (let end = points.length; end > 0; end -= 7) {
    const week = points.slice(Math.max(0, end - 7), end);
    buckets.unshift({
      label: `${shortDay(week[0].day)} – ${shortDay(week[week.length - 1].day)}`,
      value: week.reduce((sum, p) => sum + p.value, 0),
    });
  }
  return buckets;
}

const PLOT_HEIGHT = 120;

/** One measure over time as columns. Hovering or tapping a column shows its value; the summary says the total. */
export function ColumnChart({ title, points, format = String }: { title: string; points: DayPoint[]; format?: (value: number) => string }) {
  const { colors } = useTheme();
  const [active, setActive] = useState<number | null>(null);
  const buckets = toBuckets(points);
  const max = Math.max(...buckets.map((b) => b.value), 0);
  const total = points.reduce((sum, p) => sum + p.value, 0);
  const shown = active != null ? buckets[active] : undefined;
  return (
    <Card style={{ gap: spacing.sm }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Txt variant="bodyStrong" style={{ flex: 1 }}>
          {title}
        </Txt>
        <View style={{ alignItems: 'flex-end' }}>
          <Txt variant="bodyStrong">{format(shown ? shown.value : total)}</Txt>
          <Txt variant="small" muted>
            {shown ? shown.label : `${points.length} days`}
          </Txt>
        </View>
      </Row>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${title}: ${format(total)} in ${points.length} days, at most ${format(max)} in one ${points.length > 31 ? 'week' : 'day'}`}
      >
        <View style={{ height: PLOT_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: colors.border }}>
          {buckets.map((b, i) => (
            <Pressable
              key={b.label}
              onPress={() => setActive(active === i ? null : i)}
              onHoverIn={() => setActive(i)}
              onHoverOut={() => setActive(null)}
              style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 1 }}
            >
              <View
                style={{
                  width: '100%',
                  maxWidth: 24,
                  height: b.value > 0 ? Math.max(3, (b.value / max) * (PLOT_HEIGHT - 8)) : 0,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                  backgroundColor: colors.primary,
                  opacity: active == null || active === i ? 1 : 0.45,
                }}
              />
            </Pressable>
          ))}
        </View>
        <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
          <Txt variant="small" muted>
            {points.length ? shortDay(points[0].day) : ''}
          </Txt>
          <Txt variant="small" muted>
            {points.length ? shortDay(points[points.length - 1].day) : ''}
          </Txt>
        </Row>
      </View>
    </Card>
  );
}

export interface BarItem {
  key: string;
  label: string;
  value: number;
  /** What is written at the end of the row; defaults to the value. */
  text?: string;
  detail?: string;
}

/** Ranked amounts as rows with a bar. The numbers are always written out. */
export function BarList({ items, max }: { items: BarItem[]; max?: number }) {
  const { colors } = useTheme();
  const top = max ?? Math.max(...items.map((i) => i.value), 0);
  return (
    <View style={{ gap: spacing.md }}>
      {items.map((item) => (
        <View key={item.key} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt numberOfLines={2} style={{ flex: 1 }}>
              {item.label}
            </Txt>
            <Txt variant="bodyStrong">{item.text ?? String(item.value)}</Txt>
          </Row>
          <View style={{ height: 8 }}>
            <View
              style={{
                width: top > 0 ? `${Math.max(item.value > 0 ? 1 : 0, (item.value / top) * 100)}%` : 0,
                height: 8,
                borderTopRightRadius: 4,
                borderBottomRightRadius: 4,
                backgroundColor: colors.primary,
              }}
            />
          </View>
          {item.detail ? (
            <Txt variant="small" muted>
              {item.detail}
            </Txt>
          ) : null}
        </View>
      ))}
    </View>
  );
}
