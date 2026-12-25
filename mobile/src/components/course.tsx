import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Platform, Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { duration, plural, priceLabel, rating } from '@/lib/format';
import type { CourseCard as Course, Enrollment, LessonType } from '@/lib/types';
import { fonts, radius, spacing, useTheme, type World } from '@/theme';

import { hash, Scene, sceneFor, worldFor } from './art';
import { HighlightStroke, ProgressStroke, useReducedMotion } from './brand';
import { Badge, type IconName, isHovered, Row, Txt } from './ui';

const native = Platform.OS !== 'web';

/**
 * A course as a textbook: a printed cover on a block of pages. The scene on it comes from the title and the inks from the
 * id, so a course looks the same everywhere. A course picture takes the scene's place. `open` lifts the cover.
 */
export function Book({
  id,
  title,
  width,
  thumbnailUrl,
  label = true,
  open = false,
  style,
}: {
  id: string;
  title: string;
  width: number;
  thumbnailUrl?: string | null;
  /** Off for small books that stand next to their title. */
  label?: boolean;
  open?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const world = worldFor(id);
  const reduced = useReducedMotion();
  const height = Math.round(width / 0.74);
  const thick = Math.max(2, Math.round(width * 0.022));
  const corner = Math.max(3, width * 0.03);
  // Print is set in proportion to the book.
  const size = Math.min(34, Math.max(13, width * 0.102));
  const page = { position: 'absolute', left: 1, borderTopRightRadius: corner, borderBottomRightRadius: corner } as const;
  const [lift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      lift.setValue(0);
      return;
    }
    const animation = Animated.spring(lift, { toValue: open ? 1 : 0, speed: 14, bounciness: open ? 6 : 2, useNativeDriver: native });
    animation.start();
    return () => animation.stop();
  }, [open, reduced, lift]);
  return (
    <View style={[{ width, height }, style]}>
      <View style={[page, { top: thick, width: width - 1, height: height - 1, backgroundColor: world.deep }]} />
      <View style={[page, { top: thick / 2, width: width - 3, height: height - 2, backgroundColor: '#FFFFFF', overflow: 'hidden' }]}>
        {width >= 120 ? <TitlePage title={title} width={width} color={world.base} /> : null}
      </View>
      <Animated.View
        style={{
          width: width - thick,
          height: height - thick,
          backgroundColor: world.base,
          borderRadius: corner,
          borderTopLeftRadius: 2,
          borderBottomLeftRadius: 2,
          overflow: 'hidden',
          transformOrigin: 'left center',
          transform: [{ perspective: width * 5 }, { rotateY: lift.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-38deg'] }) }],
        }}
      >
        <View style={label && thumbnailUrl ? { position: 'absolute', left: 0, right: 0, bottom: 0, height: '68%' } : StyleSheet.absoluteFill}>
          {thumbnailUrl ? (
            <Image source={{ uri: thumbnailUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
          ) : (
            <Scene scene={sceneFor(title)} world={world} seed={hash(id)} sky={label ? 140 : 0} />
          )}
        </View>
        {label ? (
          <View style={{ paddingLeft: width * 0.11, paddingRight: width * 0.07, paddingTop: width * 0.085, gap: 3 }}>
            <Txt color="#FFFFFF" numberOfLines={3} style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.04, letterSpacing: -size * 0.02 }}>
              {title}
            </Txt>
          </View>
        ) : null}
        {/* The hinge of the binding. */}
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.max(4, width * 0.045), backgroundColor: 'rgba(0,0,0,0.2)' }} />
      </Animated.View>
    </View>
  );
}

/** What shows when the cover lifts: the first page. */
function TitlePage({ title, width, color }: { title: string; width: number; color: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'flex-end', paddingRight: width * 0.07, paddingTop: width * 0.12, gap: width * 0.05 }} aria-hidden importantForAccessibility="no-hide-descendants">
      <Txt color={color} numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: width * 0.13, lineHeight: width * 0.15 }}>
        {title.slice(0, 1)}
      </Txt>
      {[0.24, 0.3, 0.2, 0.28, 0.26, 0.3, 0.16].map((w, i) => (
        <View key={i} style={{ width: width * w, height: 2, backgroundColor: '#D3DAEA' }} />
      ))}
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
  const [touched, setTouched] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setTouched(true)}
      onHoverOut={() => setTouched(false)}
      onPressIn={() => setTouched(true)}
      onPressOut={() => setTouched(false)}
      accessibilityRole="button"
      accessibilityLabel={[course.title, course.teacherName ? `by ${course.teacherName}` : null, priceLabel(course), status].filter(Boolean).join(', ')}
      style={{ width, gap: 12 }}
    >
      <Book id={course.id} title={course.title} width={width} thumbnailUrl={course.thumbnailUrl} open={touched} />
      <View style={{ gap: 2 }}>
        {status ? <Badge label={status} tone={course.published ? 'primary' : 'warning'} /> : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <Price course={course} />
          <Rating course={course} />
        </Row>
        {course.teacherName ? (
          <Txt variant="smallStrong" numberOfLines={1}>
            {course.teacherName}
          </Txt>
        ) : null}
        <Txt variant="small" muted numberOfLines={1}>
          {[plural(course.lessonCount, 'lesson'), course.totalMinutes ? duration(course.totalMinutes) : null].filter(Boolean).join(' · ')}
        </Txt>
      </View>
    </Pressable>
  );
}

/** A book on a horizontal shelf. */
export function CourseTile({ course, onPress }: { course: Course; onPress: () => void }) {
  return <CourseCardView course={course} onPress={onPress} width={212} />;
}

/** A course the student has, as a wide print in its own inks. Two stand side by side when there is room. */
export function CourseBanner({ enrollment, onPress }: { enrollment: Enrollment; onPress: () => void }) {
  const done = !!enrollment.completedAt;
  const title = enrollment.courseTitle ?? 'Course';
  const world = worldFor(enrollment.courseId);
  const percent = Math.round(enrollment.combinedProgress);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${done ? 'finished' : `${percent} percent done`}`}
      style={(state) => ({
        flexGrow: 1,
        flexBasis: 330,
        minHeight: 168,
        flexDirection: 'row',
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: state.pressed || isHovered(state) ? world.deep : world.base,
      })}
    >
      <View style={{ flex: 1, padding: 18, justifyContent: 'space-between', gap: spacing.md }}>
        <View style={{ gap: 4 }}>
          <Txt variant="h2" color="#FFFFFF" numberOfLines={3}>
            {title}
          </Txt>
          {enrollment.teacherName ? (
            <Txt variant="small" color={world.pale} numberOfLines={1}>
              {enrollment.teacherName}
            </Txt>
          ) : null}
        </View>
        {done ? (
          <Row gap={6}>
            <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
            <Txt variant="bodyStrong" color="#FFFFFF">
              Finished
            </Txt>
          </Row>
        ) : (
          <Row gap={spacing.md}>
            <View style={{ flex: 1 }}>
              <ProgressStroke value={enrollment.combinedProgress} height={12} onHero />
            </View>
            <Txt variant="h3" color="#FFFFFF" style={{ minWidth: 40, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
              {percent}%
            </Txt>
          </Row>
        )}
      </View>
      <View style={{ width: '38%', maxWidth: 190, overflow: 'hidden' }}>
        <Scene scene={sceneFor(title)} world={world} seed={hash(enrollment.courseId)} />
      </View>
    </Pressable>
  );
}

/** A module as a chapter: its number stands in the colours of the course, because the order is the way through it. */
export function Chapter({ number, title, world, children }: { number: number; title: string; world: World; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface }}>
      <View style={{ width: 58, alignItems: 'center', paddingTop: 16, backgroundColor: world.base }}>
        <Txt color="#FFFFFF" style={{ fontFamily: fonts.display, fontSize: 38, lineHeight: 40 }}>
          {number}
        </Txt>
      </View>
      <View style={{ flex: 1, minWidth: 0, paddingHorizontal: 6, paddingTop: 16, paddingBottom: 8 }}>
        <Txt variant="h2" accessibilityRole="header" style={{ paddingHorizontal: spacing.md, paddingBottom: 6 }}>
          {title}
        </Txt>
        {children}
      </View>
    </View>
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
      <Txt variant={active ? 'bodyStrong' : 'body'} color={text} style={{ flex: 1 }} numberOfLines={3}>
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
