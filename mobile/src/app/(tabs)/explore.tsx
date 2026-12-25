import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, View } from 'react-native';

import { Scene, sceneFor } from '@/components/art';
import { HighlightStroke } from '@/components/brand';
import { CourseCardView } from '@/components/course';
import { Chip, EmptyState, ErrorState, isHovered, Loading, Row, SearchBox, Txt, useSettled } from '@/components/ui';
import { plural } from '@/lib/format';
import { useBookGrid, useContentWidth } from '@/lib/layout';
import { type CatalogFilters, flatten, useCatalog, useCategories } from '@/lib/queries';
import type { Category } from '@/lib/types';
import { radius, spacing, useTheme, worlds } from '@/theme';

type Filters = Omit<CatalogFilters, 'q'>;

export default function ExploreScreen() {
  const { colors } = useTheme();
  const { columns, gap, itemWidth } = useBookGrid();
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<Filters>({ categoryId: null, pricing: 'all' });
  const q = useSettled(text);
  const categories = useCategories();
  const catalog = useCatalog({ ...filters, q });
  const courses = flatten(catalog.data?.pages);
  const total = catalog.data?.pages[0]?.totalElements;
  const filtered = !!q || filters.categoryId !== null || filters.pricing !== 'all';

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.lg }}>
      <SearchBox value={text} onChangeText={setText} placeholder="Search courses, topics, tags" />
      <Subjects
        items={categories.data ?? []}
        selected={filters.categoryId}
        onSelect={(categoryId) => setFilters((f) => ({ ...f, categoryId }))}
      />
      <Row gap={spacing.sm} wrap>
        {(['all', 'free', 'premium'] as const).map((p) => (
          <Chip
            key={p}
            label={p === 'all' ? 'All' : p === 'free' ? 'Free' : 'Premium'}
            selected={filters.pricing === p}
            onPress={() => setFilters((f) => ({ ...f, pricing: p }))}
          />
        ))}
        {total ? (
          <Txt variant="small" muted style={{ marginLeft: 'auto' }}>
            {filtered ? `${plural(total, 'course')} found` : plural(total, 'course')}
          </Txt>
        ) : null}
      </Row>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        key={columns}
        data={courses}
        numColumns={columns}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl, maxWidth: 1200, width: '100%', alignSelf: 'center' }}
        columnWrapperStyle={{ gap }}
        ItemSeparatorComponent={() => <View style={{ height: 28 }} />}
        renderItem={({ item }) => <CourseCardView course={item} width={itemWidth} onPress={() => router.push(`/course/${item.id}`)} />}
        onEndReachedThreshold={0.4}
        onEndReached={() => catalog.hasNextPage && !catalog.isFetchingNextPage && catalog.fetchNextPage()}
        refreshing={catalog.isRefetching && !catalog.isFetchingNextPage}
        onRefresh={() => catalog.refetch()}
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          catalog.isLoading ? (
            <Loading />
          ) : !catalog.data ? (
            <ErrorState error={catalog.error} onRetry={() => catalog.refetch()} />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No courses found"
              message={filtered ? 'Try fewer words or another category.' : 'New courses show up here as soon as they are published.'}
              action={filtered ? 'Show all courses' : undefined}
              onAction={() => {
                setText('');
                setFilters({ categoryId: null, pricing: 'all' });
              }}
            />
          )
        }
        ListFooterComponent={catalog.isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} color={colors.primary} /> : undefined}
      />
    </View>
  );
}

/** The subjects as printed blocks. The one that is chosen has the highlighter over its name. */
function Subjects({ items, selected, onSelect }: { items: Category[]; selected: Category['id'] | null; onSelect: (id: Category['id'] | null) => void }) {
  const { colors } = useTheme();
  const gap = 12;
  const room = Math.min(useContentWidth(), 1200) - 2 * spacing.lg - 17;
  // All side by side when they fit, otherwise a row to swipe through.
  const width = Math.min(200, Math.max(156, Math.floor((room - gap * (items.length - 1)) / Math.max(1, items.length))));
  if (!items.length) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -spacing.lg, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: 4, gap }}
    >
      {items.map((c, i) => {
        const world = worlds[i % worlds.length];
        const on = selected === c.id;
        return (
          <Pressable
            key={c.id}
            onPress={() => onSelect(on ? null : c.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={c.name}
            style={(state) => ({
              width,
              height: Math.round(width * 1.28),
              borderRadius: radius.md,
              overflow: 'hidden',
              backgroundColor: state.pressed || isHovered(state) ? world.deep : world.base,
              opacity: selected !== null && !on ? 0.55 : 1,
            })}
          >
            <Scene scene={sceneFor(c.name)} world={world} seed={2} sky={112} />
            <View style={{ alignSelf: 'flex-start', marginHorizontal: 8, marginTop: 9, paddingHorizontal: 6, paddingVertical: 2 }}>
              {on ? <HighlightStroke /> : null}
              <Txt variant="h3" color={on ? colors.onHighlight : '#FFFFFF'} numberOfLines={2} style={{ lineHeight: 20 }}>
                {c.name}
              </Txt>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
