import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useTheme } from '@/theme';

import { column, ErrorState, Loading } from './ui';

/** A list that loads page by page: pull to refresh, more at the end, and a clear message when loading fails. */
export function PagedList<TPage, T>({
  query,
  itemsOf,
  keyOf,
  renderItem,
  header,
  empty,
  maxWidth = 820,
}: {
  query: UseInfiniteQueryResult<InfiniteData<TPage>>;
  itemsOf: (page: TPage) => T[];
  keyOf: (item: T) => string;
  renderItem: (item: T) => ReactElement;
  header?: ReactElement;
  empty: ReactNode;
  maxWidth?: number;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      data={query.data?.pages.flatMap(itemsOf) ?? []}
      keyExtractor={keyOf}
      renderItem={({ item }) => renderItem(item)}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={{ marginBottom: header ? spacing.md : 0 }}
      ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
      contentContainerStyle={[{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl }, column(maxWidth)]}
      onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage()}
      onEndReachedThreshold={0.4}
      refreshing={query.isRefetching && !query.isFetchingNextPage}
      onRefresh={() => query.refetch()}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListEmptyComponent={
        query.isLoading ? <Loading /> : !query.data ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : <View>{empty}</View>
      }
      ListFooterComponent={
        query.isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} color={colors.primary} /> : undefined
      }
    />
  );
}
