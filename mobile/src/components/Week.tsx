import type { Href } from 'expo-router';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { date, shortTime } from '@/lib/format';
import { fonts, spacing, useTheme } from '@/theme';

import { HighlightStroke } from './brand';
import { Card, type IconName, isHovered, ListRow, type Tone, Txt } from './ui';

export interface WeekItem {
  key: string;
  /** When it is due or starts. */
  at: string;
  title: string;
  detail: string;
  icon: IconName;
  tone: Tone;
  href: Href;
}

const DAY = 86_400_000;
const keyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * The next seven days, with a dot for everything that is due or planned. Tapping a day shows that day only.
 * What is overdue stays at the top of the list until it is done.
 */
export function Week({ items, anytime = [], empty }: { items: WeekItem[]; /** Open work without a date. */ anytime?: Omit<WeekItem, 'at'>[]; empty: string }) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7).getTime();
  const sorted = [...items].sort((a, b) => a.at.localeCompare(b.at));
  const soon = sorted.filter((item) => new Date(item.at).getTime() < end);
  const later = sorted.find((item) => new Date(item.at).getTime() >= end);
  const shown = selected ? soon.filter((item) => keyOf(new Date(item.at)) === selected) : soon.slice(0, 5);
  const color: Partial<Record<Tone, string>> = { primary: colors.primary, info: colors.info, warning: colors.warning, danger: colors.danger };
  return (
    <Card padded={false} style={{ flexGrow: 1, paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: 6 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {days.map((d, i) => {
          const key = keyOf(d);
          const here = soon.filter((item) => keyOf(new Date(item.at)) === key);
          const on = selected === key;
          return (
            <Pressable
              key={key}
              onPress={() => setSelected(on ? null : key)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${here.length ? `${here.length} planned` : 'nothing planned'}`}
              style={(state) => ({
                flex: 1,
                alignItems: 'center',
                paddingTop: 10,
                paddingBottom: 8,
                gap: 2,
                borderRadius: 10,
                borderWidth: 2,
                borderColor: on ? colors.primary : 'transparent',
                backgroundColor: i === 0 ? 'transparent' : state.pressed || isHovered(state) ? colors.primarySoft : colors.surfaceMuted,
              })}
            >
              {i === 0 ? <HighlightStroke /> : null}
              <Txt variant="caption" color={i === 0 ? colors.onHighlight : colors.textMuted}>
                {d.toLocaleDateString('en-IN', { weekday: 'short' })}
              </Txt>
              <Txt color={i === 0 ? colors.onHighlight : colors.text} style={{ fontFamily: fonts.display, fontSize: 27, lineHeight: 32, letterSpacing: -0.6 }}>
                {d.getDate()}
              </Txt>
              <View style={{ flexDirection: 'row', gap: 3, height: 7, alignItems: 'center' }}>
                {here.slice(0, 3).map((item) => (
                  <View key={item.key} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i === 0 ? colors.onHighlight : (color[item.tone] ?? colors.primary) }} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={{ paddingHorizontal: 6, paddingTop: 4 }}>
        {shown.map((item) => (
          <ListRow
            key={item.key}
            icon={item.icon}
            tone={item.tone}
            title={item.title}
            subtitle={item.detail}
            onPress={() => router.push(item.href)}
          />
        ))}
        {!shown.length ? (
          <View style={{ paddingVertical: spacing.md, gap: 2 }}>
            <Txt muted>{selected ? 'Nothing planned on this day.' : empty}</Txt>
            {!selected && later ? (
              <Txt variant="small" muted>
                Next: {later.title}, {new Date(later.at).getTime() - start.getTime() < 60 * DAY ? shortTime(later.at) : date(later.at)}
              </Txt>
            ) : null}
          </View>
        ) : null}
        {!selected
          ? anytime.slice(0, Math.max(0, 4 - shown.length)).map((item) => (
              <ListRow key={item.key} icon={item.icon} tone={item.tone} title={item.title} subtitle={item.detail} onPress={() => router.push(item.href)} />
            ))
          : null}
        {!selected && soon.length > shown.length ? (
          <Txt variant="small" muted style={{ paddingVertical: spacing.sm }}>
            {soon.length - shown.length} more this week. Tap a day to see them.
          </Txt>
        ) : null}
      </View>
    </Card>
  );
}
