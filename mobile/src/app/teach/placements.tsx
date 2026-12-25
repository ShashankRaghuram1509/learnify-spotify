import { ApplicationRow } from '@/components/placements';
import { column, EmptyState, ErrorState, Loading, Screen, Txt } from '@/components/ui';
import { useApplications, useRefreshOnFocus } from '@/lib/queries';

export default function TeachingPlacementsScreen() {
  const applications = useApplications('teaching');
  useRefreshOnFocus(applications.refetch);
  if (applications.isLoading) return <Loading />;
  if (!applications.data) return <ErrorState error={applications.error} onRetry={() => applications.refetch()} />;
  return (
    <Screen contentStyle={column(820)} refreshing={applications.isRefetching} onRefresh={() => applications.refetch()}>
      {applications.data.length ? (
        <>
          <Txt muted>Open an application to write a recommendation for your student.</Txt>
          {applications.data.map((a) => (
            <ApplicationRow key={a.id} application={a} showStudent />
          ))}
        </>
      ) : (
        <EmptyState icon="briefcase-outline" title="No applications yet" message="Job applications of students in your courses appear here." />
      )}
    </Screen>
  );
}
