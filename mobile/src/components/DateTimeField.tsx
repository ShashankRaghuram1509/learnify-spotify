import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { createElement } from 'react';
import { Platform, Pressable, type StyleProp, View, type ViewStyle } from 'react-native';

import { date, dateTime } from '@/lib/format';
import { radius, spacing, typography, useTheme } from '@/theme';

import { Button, Icon, Row, Txt } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** What to offer first: tomorrow at 6 pm. */
function suggestion(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(18, 0, 0, 0);
  return d;
}

/**
 * Picks a date, or a date and time, with the platform's own picker. The value is an ISO timestamp, or "2027-01-31" when
 * mode is "date"; null means not set.
 */
export function DateTimeField({
  label,
  value,
  onChange,
  mode = 'datetime',
  error,
  hint,
  optional,
  containerStyle,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  mode?: 'date' | 'datetime';
  error?: string | null;
  hint?: string;
  /** Shows a button that clears the value. */
  optional?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors, isDark } = useTheme();
  const withTime = mode === 'datetime';
  const current = value ? new Date(withTime ? value : `${value}T00:00:00`) : null;
  const store = (d: Date) => onChange(withTime ? d.toISOString() : localDate(d));

  const pickOnAndroid = () => {
    const start = current ?? suggestion();
    DateTimePickerAndroid.open({
      value: start,
      mode: 'date',
      onChange: (event: DateTimePickerEvent, day?: Date) => {
        if (event.type !== 'set' || !day) return;
        if (!withTime) {
          store(day);
          return;
        }
        DateTimePickerAndroid.open({
          value: start,
          mode: 'time',
          onChange: (timeEvent: DateTimePickerEvent, time?: Date) => {
            if (timeEvent.type !== 'set' || !time) return;
            store(new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes()));
          },
        });
      },
    });
  };

  const border = { borderWidth: 1, borderColor: error ? colors.danger : colors.border, borderRadius: radius.md, backgroundColor: colors.surface };
  let control;
  if (Platform.OS === 'web') {
    const text = current ? localDate(current) + (withTime ? `T${pad(current.getHours())}:${pad(current.getMinutes())}` : '') : '';
    control = createElement('input', {
      type: withTime ? 'datetime-local' : 'date',
      value: text,
      'aria-label': label,
      onChange: (e: { target: { value: string } }) => {
        const next = e.target.value;
        if (!next) onChange(null);
        else store(new Date(withTime ? next : `${next}T00:00:00`));
      },
      style: {
        ...typography.body,
        lineHeight: '22px',
        fontFamily: 'inherit',
        flex: 1,
        minWidth: 0,
        height: 44,
        padding: '0 12px',
        boxSizing: 'border-box',
        color: colors.text,
        colorScheme: isDark ? 'dark' : 'light',
        backgroundColor: colors.surface,
        border: `1px solid ${error ? colors.danger : colors.border}`,
        borderRadius: radius.md,
      },
    });
  } else if (Platform.OS === 'ios' && current) {
    control = (
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        <DateTimePicker
          value={current}
          mode={mode}
          display="compact"
          accentColor={colors.primary}
          themeVariant={isDark ? 'dark' : 'light'}
          onChange={(_event: DateTimePickerEvent, next?: Date) => next && store(next)}
        />
      </View>
    );
  } else {
    control = (
      <Pressable
        onPress={Platform.OS === 'ios' ? () => store(suggestion()) : pickOnAndroid}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: value ? (withTime ? dateTime(value) : date(value)) : 'Not set' }}
        style={[border, { flex: 1, minHeight: 46, paddingHorizontal: spacing.md, justifyContent: 'center' }]}
      >
        <Row>
          <Icon name="calendar-outline" size={18} color={colors.textMuted} />
          <Txt muted={!value}>{value ? (withTime ? dateTime(value) : date(value)) : 'Choose…'}</Txt>
        </Row>
      </Pressable>
    );
  }
  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      <Txt variant="smallStrong">{label}</Txt>
      <Row>
        {control}
        {optional && value ? <Button title="Clear" variant="ghost" size="sm" onPress={() => onChange(null)} /> : null}
      </Row>
      {error || hint ? (
        <Txt variant="small" muted={!error} color={error ? colors.danger : undefined}>
          {error ?? hint}
        </Txt>
      ) : null}
    </View>
  );
}
