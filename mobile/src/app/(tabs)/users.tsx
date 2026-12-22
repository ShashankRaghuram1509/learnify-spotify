import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, TextInput, View } from 'react-native';

import { Avatar, Badge, Button, Chip, ChipScroller, EmptyState, ErrorState, Loading, Row, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import { confirm, useToast } from '@/lib/feedback';
import { date } from '@/lib/format';
import { flatten, useAdminUsers } from '@/lib/queries';
import type { Role, User } from '@/lib/types';
import { radius, spacing, typography, useTheme } from '@/theme';

const ROLE_FILTERS = [
  { value: 'all', label: 'Everyone' },
  { value: 'student', label: 'Students' },
  { value: 'teacher', label: 'Instructors' },
  { value: 'admin', label: 'Admins' },
];

export default function UsersScreen() {
  const { colors } = useTheme();
  const me = useUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const users = useAdminUsers(q, role);
  const list = flatten(users.data?.pages);

  useEffect(() => {
    const t = setTimeout(() => setQ(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  const update = useMutation({
    mutationFn: (change: { user: User; roles?: Role[]; enabled?: boolean }) =>
      change.roles
        ? api.put<User>(`/api/admin/users/${change.user.id}/roles`, { roles: change.roles })
        : api.put<User>(`/api/admin/users/${change.user.id}/status`, { enabled: change.enabled }),
    onSuccess: (user) => {
      toast.success(`${user.fullName} updated`);
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: toast.error,
  });

  const toggleRole = async (user: User, r: Role) => {
    const has = user.roles.includes(r);
    const roles = has ? user.roles.filter((x) => x !== r) : [...user.roles, r];
    if (!roles.length) roles.push('student');
    const label = r === 'teacher' ? 'instructor' : r;
    if (await confirm(has ? `Remove ${label} role?` : `Make ${label}?`, `${user.fullName} (${user.email})`, 'Confirm')) {
      update.mutate({ user, roles });
    }
  };

  const toggleEnabled = async (user: User) => {
    const ok = await confirm(
      user.enabled ? 'Disable this account?' : 'Enable this account?',
      user.enabled ? `${user.fullName} won't be able to sign in until you enable the account again.` : `${user.fullName} can sign in again.`,
      user.enabled ? 'Disable' : 'Enable',
      user.enabled,
    );
    if (ok) update.mutate({ user, enabled: !user.enabled });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={list}
        keyExtractor={(u) => u.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, maxWidth: 820, width: '100%', alignSelf: 'center' }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md, marginBottom: spacing.sm }}>
            <Button title="New instructor" icon="person-add-outline" onPress={() => router.push('/admin/new-instructor')} />
            <Row
              gap={spacing.sm}
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, height: 46 }}
            >
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Search by name or email"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                style={[typography.body, { flex: 1, color: colors.text, height: '100%' }]}
                accessibilityLabel="Search users"
              />
            </Row>
            <ChipScroller>
              {ROLE_FILTERS.map((f) => (
                <Chip key={f.value} label={f.label} selected={role === f.value} onPress={() => setRole(f.value)} />
              ))}
            </ChipScroller>
            <Txt variant="small" muted>
              {users.data?.pages[0]?.totalElements ?? 0} people
            </Txt>
          </View>
        }
        renderItem={({ item: user }) => {
          const open = openId === user.id;
          const self = user.id === me.id;
          return (
            <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
              <Pressable
                onPress={() => setOpenId(open ? null : user.id)}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, opacity: pressed ? 0.7 : 1 })}
              >
                <Avatar name={user.fullName} size={40} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="bodyStrong" numberOfLines={1}>
                    {user.fullName}
                    {self ? ' (you)' : ''}
                  </Txt>
                  <Txt variant="small" muted numberOfLines={1}>
                    {user.email}
                  </Txt>
                  <Row gap={6} wrap>
                    {user.roles.map((r) => (
                      <Badge key={r} label={r === 'teacher' ? 'instructor' : r} tone={r === 'admin' ? 'danger' : r === 'teacher' ? 'info' : 'neutral'} />
                    ))}
                    {!user.enabled ? <Badge label="disabled" tone="warning" /> : null}
                    {user.subscription.active ? <Badge label={user.subscription.tier ?? 'plan'} tone="premium" icon="diamond" /> : null}
                  </Row>
                </View>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
              </Pressable>
              {open ? (
                <View style={{ padding: spacing.md, paddingTop: 0, gap: spacing.sm }}>
                  <Txt variant="small" muted>
                    Joined {date(user.createdAt)}
                    {user.phone ? ` · ${user.phone}` : ''}
                  </Txt>
                  {self ? (
                    <Txt variant="small" muted>
                      You can’t change your own roles or status.
                    </Txt>
                  ) : (
                    <Row gap={spacing.sm} wrap>
                      <Button
                        size="sm"
                        variant="outline"
                        title={user.roles.includes('teacher') ? 'Remove instructor' : 'Make instructor'}
                        onPress={() => toggleRole(user, 'teacher')}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        title={user.roles.includes('admin') ? 'Remove admin' : 'Make admin'}
                        onPress={() => toggleRole(user, 'admin')}
                      />
                      <Button
                        size="sm"
                        variant={user.enabled ? 'danger' : 'secondary'}
                        title={user.enabled ? 'Disable' : 'Enable'}
                        onPress={() => toggleEnabled(user)}
                      />
                    </Row>
                  )}
                </View>
              ) : null}
            </View>
          );
        }}
        onEndReached={() => users.hasNextPage && !users.isFetchingNextPage && users.fetchNextPage()}
        onEndReachedThreshold={0.4}
        refreshing={users.isRefetching && !users.isFetchingNextPage}
        onRefresh={() => users.refetch()}
        ListEmptyComponent={
          users.isLoading ? <Loading /> : users.isError ? <ErrorState error={users.error} onRetry={() => users.refetch()} /> : <EmptyState icon="people-outline" title="No one matches" />
        }
        ListFooterComponent={users.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
      />
    </View>
  );
}
