import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Pressable, type StyleProp, View, type ViewStyle } from 'react-native';

import { duration, plural, priceLabel, rating } from '@/lib/format';
import type { CourseCard as Course, Enrollment, LessonType } from '@/lib/types';
import { coverColors, fonts, radius, spacing, useTheme } from '@/theme';

import { CoverPattern, HighlightStroke, rulingFor } from './brand';
import { Badge, Card, type IconName, isHovered, ProgressBar, Row, Txt } from './ui';

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export const coverColor = (id: string) => coverColors[hash(id) % coverColors.length];

/**
 * A course as an exercise book: a coloured cover with a printed ruling, a bound spine on the left and a name label.
 * The colour and ruling come from the id, so a course always looks the same. A course picture takes the ruling's place.
 */
export function Book({
  id,
  title,
  width,
  author,
  thumbnailUrl,
  label = true,
  style,
}: {
  id: string;
  title: string;
  width: number;
  author?: string | null;
  thumbnailUrl?: string | null;
  /** Off for small books that stand next to their title. */
  label?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const color = coverColor(id);
  const spine = Math.max(5, width * 0.06);
  // The label is set in proportion to the book, like print.
  const size = Math.min(27, Math.max(14.5, width * 0.092));
  return (
    <View
      style={[
        {
          width,
          height: Math.round(width / 0.77),
          backgroundColor: color,
          borderTopLeftRadius: 3,
          borderBottomLeftRadius: 3,
          borderTopRightRadius: Math.max(7, width * 0.07),
          borderBottomRightRadius: Math.max(7, width * 0.07),
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <CoverPattern ruling={rulingFor(hash(`${id}r`))} scale={width > 90 ? 1 : 0.55} />
      {thumbnailUrl ? (
        <Image source={{ uri: thumbnailUrl }} style={{ position: 'absolute', inset: 0 }} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
      ) : null}
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: spine, backgroundColor: 'rgba(0,0,0,0.24)' }} />
      {label ? (
        <View
          style={{
            position: 'absolute',
            left: spine + width * 0.07,
            right: width * 0.08,
            ...(thumbnailUrl ? { bottom: width * 0.1 } : { top: width * 0.17 }),
            backgroundColor: '#FFFFFF',
            borderRadius: 4,
            padding: Math.max(3, width * 0.018),
          }}
        >
          <View
            style={{
              borderWidth: 1.5,
              borderColor: color,
              borderRadius: 2,
              paddingHorizontal: Math.max(7, width * 0.045),
              paddingVertical: Math.max(6, width * 0.04),
            }}
          >
            <Txt color="#12183A" numberOfLines={4} style={{ fontFamily: fonts.heading, fontSize: size, lineHeight: size * 1.16, letterSpacing: -0.2 }}>
              {title}
            </Txt>
            {author ? (
              <View style={{ borderTopWidth: 1, borderTopColor: '#CBD7F3', marginTop: 6, paddingTop: 5 }}>
                <Txt color="#545D80" numberOfLines={1} style={{ fontFamily: fonts.medium, fontSize: Math.max(11.5, size * 0.62), lineHeight: Math.max(15, size * 0.85) }}>
                  {author}
                </Txt>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Price({ course }: { course: Pick<Course, 'premium' | 'price'> }) {
  const { colors } = useTheme();
  const paid = course.premium && Number(course.price) > 0;
  return (
    <Txt variant="bodyStrong" color={paid ? colors.text : colors.success}>
      {priceLabel(course)}
    </Txt>
  );
}

function Rating({ course }: { course: Pick<Course, 'averageRating' | 'reviewCount'> }) {
  const { colors } = useTheme();
  return (
    <Row gap={4}>
      {course.averageRating != null ? <Ionicons name="star" size={14} color={colors.star} /> : null}
      <Txt variant="small" muted>
        {rating(course.averageRating)}
        {course.reviewCount ? ` (${course.reviewCount})` : ''}
      </Txt>
    </Row>
  );
}

/** A book in a grid or on a shelf, with its price, rating and length underneath. */
export function CourseCardView({
  course,
  onPress,
  status,
  width,
}: {
  course: Course;
  onPress: () => void;
  status?: string;
  width: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[course.title, course.teacherName ? `by ${course.teacherName}` : null, priceLabel(course), status].filter(Boolean).join(', ')}
      style={(state) => ({ width, gap: 10, transform: [{ translateY: isHovered(state) ? -4 : 0 }], opacity: state.pressed ? 0.8 : 1 })}
    >
      <Book id={course.id} title={course.title} width={width} author={course.teacherName} thumbnailUrl={course.thumbnailUrl} />
      <View style={{ gap: 2 }}>
        {status ? <Badge label={status} tone={course.published ? 'primary' : 'warning'} /> : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <Price course={course} />
          <Rating course={course} />
        </Row>
        <Txt variant="small" muted numberOfLines={1}>
          {[plural(course.lessonCount, 'lesson'), course.totalMinutes ? duration(course.totalMinutes) : null].filter(Boolean).join(' · ')}
        </Txt>
      </View>
    </Pressable>
  );
}

/** A book on a horizontal shelf. */
export function CourseTile({ course, onPress }: { course: Course; onPress: () => void }) {
  return <CourseCardView course={course} onPress={onPress} width={168} />;
}

export function EnrollmentRow({ enrollment, onPress }: { enrollment: Enrollment; onPress: () => void }) {
  const { colors } = useTheme();
  const done = !!enrollment.completedAt;
  const title = enrollment.courseTitle ?? 'Course';
  return (
    <Card onPress={onPress} padded={false}>
      <Row gap={spacing.lg} style={{ padding: 14 }}>
        <Book id={enrollment.courseId} title={title} width={58} label={false} />
        <View style={{ flex: 1, gap: 5 }}>
          <Txt variant="h3" numberOfLines={2}>
            {title}
          </Txt>
          {done ? (
            <Row gap={6}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Txt variant="smallStrong" color={colors.success}>
                Completed
              </Txt>
            </Row>
          ) : (
            <Row gap={spacing.md}>
              <View style={{ flex: 1 }}>
                <ProgressBar value={enrollment.combinedProgress} />
              </View>
              <Txt variant="smallStrong" style={{ minWidth: 38, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                {Math.round(enrollment.combinedProgress)}%
              </Txt>
            </Row>
          )}
          {enrollment.teacherName ? (
            <Txt variant="small" muted numberOfLines={1}>
              {enrollment.teacherName}
            </Txt>
          ) : null}
        </View>
      </Row>
    </Card>
  );
}

export const lessonIcon: Record<LessonType, IconName> = {
  video: 'play-outline',
  text: 'reader-outline',
  pdf: 'document-attach-outline',
  link: 'link-outline',
};

/** A line in the table of contents. The highlighter lies on the lesson that is open. */
export function LessonRow({
  title,
  type,
  minutes,
  done,
  active,
  locked,
  onPress,
}: {
  title: string;
  type: LessonType;
  minutes?: number | null;
  done?: boolean;
  active?: boolean;
  locked?: boolean;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const text = active ? colors.onHighlight : colors.text;
  const muted = active ? colors.onHighlight : colors.textMuted;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={[title, done ? 'done' : null, locked ? 'locked' : null, minutes ? duration(minutes) : null].filter(Boolean).join(', ')}
      style={(state) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        minHeight: 48,
        paddingVertical: 10,
        paddingHorizontal: spacing.md,
        borderRadius: radius.sm,
        backgroundColor: !active && (state.pressed || (!!onPress && isHovered(state))) ? colors.surfaceMuted : 'transparent',
      })}
    >
      {active ? <HighlightStroke /> : null}
      <Ionicons
        name={done ? 'checkmark-circle' : locked ? 'lock-closed-outline' : lessonIcon[type]}
        size={20}
        color={done && !active ? colors.success : muted}
      />
      <Txt variant={active ? 'bodyStrong' : 'body'} color={text} style={{ flex: 1 }} numberOfLines={2}>
        {title}
      </Txt>
      {minutes ? (
        <Txt variant="small" color={muted}>
          {duration(minutes)}
        </Txt>
      ) : null}
    </Pressable>
  );
}
