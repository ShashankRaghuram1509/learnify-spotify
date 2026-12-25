import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';

import { CourseCardView } from '@/components/course';
import { Chip, ChipScroller, EmptyState, ErrorState, Loading, SearchBox, Txt, useSettled } from '@/components/ui';
import { plural } from '@/lib/format';
import { useBookGrid } from '@/lib/layout';
import { type CatalogFilters, flatten, useCatalog, useCategories } from '@/lib/queries';
import { spacing, useTheme } from '@/theme';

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
      <ChipScroller>
        {(['all', 'free', 'premium'] as const).map((p) => (
          <Chip
            key={p}
            label={p === 'all' ? 'All' : p === 'free' ? 'Free' : 'Premium'}
            selected={filters.pricing === p}
            onPress={() => setFilters((f) => ({ ...f, pricing: p }))}
          />
        ))}
        <View style={{ width: 1.5, backgroundColor: colors.border, marginHorizontal: 4, marginVertical: 6 }} />
        {(categories.data ?? []).map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            selected={filters.categoryId === c.id}
            onPress={() => setFilters((f) => ({ ...f, categoryId: f.categoryId === c.id ? null : c.id }))}
          />
        ))}
      </ChipScroller>
      {total ? (
        <Txt variant="small" muted>
          {filtered ? `${plural(total, 'course')} found` : plural(total, 'course')}
        </Txt>
      ) : null}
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
