import ErrorState from "./error-state";
import LoadingState from "./loading-state";
import RowsSkeleton from "./rows-skeleton";

// Data already shown stays on screen while it is read again, also when that read fails.
export default function QueryState({ query, label, children }) {
  if (query.isPending) {
    return (
      <LoadingState label={label}>
        <RowsSkeleton />
      </LoadingState>
    );
  }
  if (query.data === undefined) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  return children(query.data);
}
