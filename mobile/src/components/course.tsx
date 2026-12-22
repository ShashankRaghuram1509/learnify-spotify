import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, View } from 'react-native';

import { duration, plural, priceLabel, rating } from '@/lib/format';
import type { CourseCard as Course, Enrollment, LessonType } from '@/lib/types';
import { coverGradients, radius, spacing, useTheme } from '@/theme';

import { Badge, Card, type IconName, ProgressBar, Row, Txt } from './ui';

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** The course thumbnail, or a generated cover in one of the brand gradients when there is none. */
export function CourseCover({
  id,
  title,
  thumbnailUrl,
  height = 140,
  rounded = 0,
}: {
  id: string;
  title: string;
  thumbnailUrl?: string | null;
  height?: number;
  rounded?: number;
}) {
  if (thumbnailUrl) {
    return (
      <Image
        source={{ uri: thumbnailUrl }}
        style={{ width: '100%', height, borderRadius: rounded }}
        contentFit="cover"
        transition={150}
        accessibilityIgnoresInvertColors
      />
    );
  }
  const [from, to] = coverGradients[hash(id) % coverGradients.length];
  const initials = title
    .split(/\s+/)
    .filter((word) => /^[A-Za-z0-9]/.test(word) && word.length > 2)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
  return (
    <LinearGradient
      colors={[from, to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: '100%', height, borderRadius: rounded, justifyContent: 'flex-end', padding: spacing.md, overflow: 'hidden' }}
    >
      <Ionicons
        name="school"
        size={height * 0.9}
        color="rgba(255,255,255,0.08)"
        style={{ position: 'absolute', right: -height * 0.12, top: -height * 0.05 }}
      />
      <Txt variant="display" color="rgba(255,255,255,0.95)" style={{ fontSize: Math.min(34, height / 3.6) }}>
        {initials || 'L'}
      </Txt>
    </LinearGradient>
  );
}

function PriceBadge({ course }: { course: Pick<Course, 'premium' | 'price'> }) {
  if (course.premium && Number(course.price) > 0) {
    return <Badge label={priceLabel(course)} tone="premium" icon="diamond" />;
  }
  return <Badge label="Free" tone="success" />;
}

export function CourseMeta({ course }: { course: Course }) {
  const { colors } = useTheme();
  return (
    <Row gap={spacing.md} wrap>
      <Row gap={4}>
        <Ionicons name="star" size={13} color={colors.premium} />
        <Txt variant="small" muted>
          {rating(course.averageRating)}
          {course.reviewCount ? ` (${course.reviewCount})` : ''}
        </Txt>
      </Row>
      <Row gap={4}>
        <Ionicons name="play-circle-outline" size={14} color={colors.textMuted} />
        <Txt variant="small" muted>
          {plural(course.lessonCount, 'lesson')}
        </Txt>
      </Row>
      {course.totalMinutes ? (
        <Row gap={4}>
          <Ionicons name="time-outline" size={14} color={colors.textMuted} />
          <Txt variant="small" muted>
            {duration(course.totalMinutes)}
          </Txt>
        </Row>
      ) : null}
    </Row>
  );
}

/** Full-width catalog card. */
export function CourseCardView({ course, onPress, status }: { course: Course; onPress: () => void; status?: string }) {
  return (
    <Card onPress={onPress} padded={false}>
      <CourseCover id={course.id} title={course.title} thumbnailUrl={course.thumbnailUrl} height={150} />
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <PriceBadge course={course} />
          {status ? <Badge label={status} tone={course.published ? 'info' : 'warning'} /> : null}
        </Row>
        <Txt variant="h3" numberOfLines={2}>
          {course.title}
        </Txt>
        {course.teacherName ? (
          <Txt variant="small" muted numberOfLines={1}>
            by {course.teacherName}
          </Txt>
        ) : null}
        <CourseMeta course={course} />
      </View>
    </Card>
  );
}

/** Narrow card for horizontal shelves. */
export function CourseTile({ course, onPress }: { course: Course; onPress: () => void }) {
  return (
    <Card onPress={onPress} padded={false} style={{ width: 230 }}>
      <CourseCover id={course.id} title={course.title} thumbnailUrl={course.thumbnailUrl} height={110} />
      <View style={{ padding: spacing.md, gap: 6 }}>
        <PriceBadge course={course} />
        <Txt variant="bodyStrong" numberOfLines={2} style={{ minHeight: 44 }}>
          {course.title}
        </Txt>
        <Txt variant="small" muted numberOfLines={1}>
          {course.teacherName ?? 'Learnify'}
        </Txt>
      </View>
    </Card>
  );
}

export function EnrollmentRow({ enrollment, onPress }: { enrollment: Enrollment; onPress: () => void }) {
  const { colors } = useTheme();
  const done = !!enrollment.completedAt;
  return (
    <Card onPress={onPress} padded={false}>
      <Row gap={spacing.md} style={{ padding: spacing.md }}>
        <View style={{ width: 72, borderRadius: radius.md, overflow: 'hidden' }}>
          <CourseCover id={enrollment.courseId} title={enrollment.courseTitle ?? 'Course'} height={72} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Txt variant="bodyStrong" numberOfLines={2}>
            {enrollment.courseTitle ?? 'Course'}
          </Txt>
          <ProgressBar value={enrollment.combinedProgress} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="small" muted>
              {enrollment.teacherName ?? ''}
            </Txt>
            {done ? (
              <Row gap={4}>
                <Ionicons name="ribbon" size={14} color={colors.primary} />
                <Txt variant="smallStrong" color={colors.primary}>
                  Completed
                </Txt>
              </Row>
            ) : (
              <Txt variant="smallStrong">{enrollment.combinedProgress}%</Txt>
            )}
          </Row>
        </View>
      </Row>
    </Card>
  );
}

export const lessonIcon: Record<LessonType, IconName> = {
  video: 'play-circle-outline',
  text: 'document-text-outline',
  pdf: 'document-attach-outline',
  link: 'link-outline',
};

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
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        backgroundColor: active ? colors.primarySoft : pressed ? colors.surfaceMuted : 'transparent',
      })}
    >
      <Ionicons
        name={done ? 'checkmark-circle' : locked ? 'lock-closed-outline' : lessonIcon[type]}
        size={20}
        color={done ? colors.primary : colors.textMuted}
      />
      <Txt variant={active ? 'bodyStrong' : 'body'} style={{ flex: 1 }} numberOfLines={2}>
        {title}
      </Txt>
      {minutes ? (
        <Txt variant="small" muted>
          {duration(minutes)}
        </Txt>
      ) : null}
    </Pressable>
  );
}
