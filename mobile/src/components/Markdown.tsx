import { Fragment, type ReactNode } from 'react';
import { Linking, Platform, Text, View } from 'react-native';

import { fonts, radius, spacing, typography, useTheme } from '@/theme';

/**
 * Renders the small Markdown subset used in lessons and assignment briefs: headings, paragraphs,
 * bullet and numbered lists, fenced code, block quotes, **bold**, *italic*, `code` and [links](url).
 */
export function Markdown({ text }: { text: string | null | undefined }) {
  const { colors } = useTheme();
  if (!text) return null;
  const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
  const blocks: ReactNode[] = [];
  // Text pasted from other programs can use other line breaks; without this a paragraph would never end.
  const lines = text.replace(/\r\n?|[\u2028\u2029]/g, '\n').split('\n');
  let i = 0;
  let key = 0;

  const inline = (value: string, bold: string = fonts.bold): ReactNode[] => {
    const parts: ReactNode[] = [];
    const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*|(?<![\p{L}\p{N}_])_[^_\s][^_]*_(?![\p{L}\p{N}_]))/gu;
    let last = 0;
    let match: RegExpExecArray | null;
    let n = 0;
    while ((match = pattern.exec(value))) {
      if (match.index > last) parts.push(value.slice(last, match.index));
      const token = match[0];
      if (token.startsWith('**')) {
        parts.push(<Text key={n++} style={{ fontFamily: bold }}>{token.slice(2, -2)}</Text>);
      } else if (token.startsWith('`')) {
        parts.push(
          <Text key={n++} style={{ fontFamily: mono, backgroundColor: colors.surfaceMuted, fontSize: 14 }}>
            {token.slice(1, -1)}
          </Text>,
        );
      } else if (token.startsWith('[')) {
        const label = token.slice(1, token.indexOf(']'));
        const url = token.slice(token.indexOf('(') + 1, -1);
        const safe = /^https?:\/\//i.test(url);
        parts.push(
          <Text
            key={n++}
            style={{ color: colors.primary, textDecorationLine: 'underline' }}
            onPress={safe ? () => Linking.openURL(url) : undefined}
          >
            {label}
          </Text>,
        );
      } else {
        parts.push(<Text key={n++} style={{ fontFamily: fonts.italic }}>{token.slice(1, -1)}</Text>);
      }
      last = match.index + token.length;
    }
    if (last < value.length) parts.push(value.slice(last));
    return parts;
  };

  const body = [typography.body, { color: colors.text }];

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.trim().startsWith('```')) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++]);
      i++;
      blocks.push(
        <View key={key++} style={{ backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md }}>
          <Text style={{ fontFamily: mono, fontSize: 13, lineHeight: 19, color: colors.text }}>{code.join('\n')}</Text>
        </View>,
      );
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const style = level === 1 ? typography.title : level === 2 ? typography.h2 : typography.h3;
      blocks.push(
        <Text key={key++} style={[style, { color: colors.text, marginTop: blocks.length ? spacing.sm : 0 }]}>
          {inline(heading[2], fonts.display)}
        </Text>,
      );
      i++;
      continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      const items: { marker: string; text: string }[] = [];
      while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
        const m = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/)!;
        items.push({ marker: /\d/.test(m[1]) ? m[1].replace(')', '.') : '•', text: m[2] });
        i++;
      }
      blocks.push(
        <View key={key++} style={{ gap: 6 }}>
          {items.map((item, index) => (
            <View key={index} style={{ flexDirection: 'row', gap: spacing.sm, paddingRight: spacing.sm }}>
              <Text style={[body, { minWidth: 18, color: colors.textMuted }]}>{item.marker}</Text>
              <Text style={[body, { flex: 1 }]}>{inline(item.text)}</Text>
            </View>
          ))}
        </View>,
      );
      continue;
    }
    if (line.startsWith('>')) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push(
        <View key={key++} style={{ borderLeftWidth: 3, borderLeftColor: colors.primary, paddingLeft: spacing.md }}>
          <Text style={[body, { color: colors.textMuted }]}>{inline(quote.join(' '))}</Text>
        </View>,
      );
      continue;
    }
    // The first line always belongs to the paragraph, whatever it starts with, so the loop always moves on.
    const paragraph: string[] = [lines[i++].trim()];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s|```|>|\s*([-*+]|\d+[.)])\s+)/.test(lines[i])
    ) {
      paragraph.push(lines[i++].trim());
    }
    blocks.push(
      <Text key={key++} style={body}>
        {inline(paragraph.join(' '))}
      </Text>,
    );
  }
  return <View style={{ gap: spacing.md }}>{blocks.map((block, index) => <Fragment key={index}>{block}</Fragment>)}</View>;
}
