import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, TextInput, useWindowDimensions, View } from 'react-native';

import { CourseCardView } from '@/components/course';
import { Chip, ChipScroller, EmptyState, ErrorState, Loading, Row, Txt } from '@/components/ui';
import { type CatalogFilters, flatten, useCatalog, useCategories } from '@/lib/queries';
import { radius, spacing, typography, useTheme } from '@/theme';

export default function ExploreScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const columns = width >= 1100 ? 3 : width >= 720 ? 2 : 1;
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<CatalogFilters>({ q: '', categoryId: null, pricing: 'all' });
  const categories = useCategories();
  const catalog = useCatalog(filters);
  const courses = flatten(catalog.data?.pages);
  const total = catalog.data?.pages[0]?.totalElements;

  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.q === text ? f : { ...f, q: text })), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
      <Row
        gap={spacing.sm}
        style={{
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          height: 46,
        }}
      >
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Search courses, topics, tags"
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search courses"
          style={[typography.body, { flex: 1, color: colors.text, height: '100%' }]}
        />
        {text ? <Ionicons name="close-circle" size={18} color={colors.textMuted} onPress={() => setText('')} /> : null}
      </Row>
      <ChipScroller>
        {(['all', 'free', 'premium'] as const).map((p) => (
          <Chip
            key={p}
            label={p === 'all' ? 'All' : p === 'free' ? 'Free' : 'Premium'}
            icon={p === 'premium' ? 'diamond-outline' : undefined}
            selected={filters.pricing === p}
            onPress={() => setFilters((f) => ({ ...f, pricing: p }))}
          />
        ))}
        <View style={{ width: 1, backgroundColor: colors.border, marginHorizontal: 2 }} />
        {(categories.data ?? []).map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            selected={filters.categoryId === c.id}
            onPress={() => setFilters((f) => ({ ...f, categoryId: f.categoryId === c.id ? null : c.id }))}
          />
        ))}
      </ChipScroller>
      {total !== undefined ? (
        <Txt variant="small" muted>
          {total} course{total === 1 ? '' : 's'}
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
        contentContainerStyle={{ padding: spacing.lg, maxWidth: 1200, width: '100%', alignSelf: 'center' }}
        columnWrapperStyle={columns > 1 ? { gap: spacing.lg } : undefined}
        ItemSeparatorComponent={() => <View style={{ height: spacing.lg }} />}
        renderItem={({ item }) => (
          <View style={{ flex: 1 / columns }}>
            <CourseCardView course={item} onPress={() => router.push(`/course/${item.id}`)} />
          </View>
        )}
        onEndReachedThreshold={0.4}
        onEndReached={() => catalog.hasNextPage && !catalog.isFetchingNextPage && catalog.fetchNextPage()}
        refreshing={catalog.isRefetching && !catalog.isFetchingNextPage}
        onRefresh={() => catalog.refetch()}
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          catalog.isLoading ? (
            <Loading />
          ) : catalog.isError ? (
            <ErrorState error={catalog.error} onRetry={() => catalog.refetch()} />
          ) : (
            <EmptyState icon="search-outline" title="No courses found" message="Try another search or filter." />
          )
        }
        ListFooterComponent={catalog.isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} color={colors.primary} /> : undefined}
      />
    </View>
  );
}
