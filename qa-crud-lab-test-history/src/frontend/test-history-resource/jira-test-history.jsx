
import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';

import ForgeReconciler, {
  Button,
  Heading,
  Link,
  Stack,
  Text,
  useProductContext,
} from '@forge/react';

function formatDate(value) {
  if (!value) return 'Unknown';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

function formatDuration(value) {
  if (typeof value !== 'number') return 'Unknown';

  if (value < 1000) {
    return `${value} ms`;
  }

  return `${(value / 1000).toFixed(2)} seconds`;
}

function App() {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key;

  const [records, setRecords] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const loadHistory = useCallback(async (cursor = null) => {
    if (!issueKey) return;

    if (cursor) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setError(null);
    }

    try {
      const response = await invoke('getExecutionHistory', {
        cursor,
      });

      if (cursor) {
        setRecords((previous) => [
          ...previous,
          ...response.records,
        ]);
      } else {
        setRecords(response.records);
      }

      setNextCursor(response.nextCursor);
    } catch (err) {
      console.error('Failed to load test history:', err);

      setError(
        err?.message || 'Unable to load test execution history.'
      );
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [issueKey]);

  useEffect(() => {
    if (issueKey) {
      loadHistory();
    }
  }, [issueKey, loadHistory]);

  const handleLoadMore = () => {
    if (nextCursor && !loadingMore) {
      loadHistory(nextCursor);
    }
  };

  return (
    <Stack space="space.200">
      <Heading as="h3">Test execution history</Heading>

      <Text>
        Jira issue: {issueKey || 'Loading issue context...'}
      </Text>

      <Text>==============================</Text>

      {loading && (
        <Text>Loading execution history...</Text>
      )}

      {error && (
        <Stack space="space.100">
          <Text>Error: {error}</Text>
          <Button onClick={() => loadHistory()}>
            Retry
          </Button>
        </Stack>
      )}

      {!loading && !error && records.length === 0 && (
        <Text>
          No test executions recorded for this Jira issue yet.
        </Text>
      )}

      {!error && records.map((execution, index) => (
        <React.Fragment key={execution.id || index}>
          <Stack space="space.100">
            <Heading as="h4">{execution.testId}</Heading>

            <Text>Result: {execution.result}</Text>

            <Text>
              Executed: {formatDate(execution.executedAt)}
            </Text>

            <Text>
              Duration: {formatDuration(execution.durationMs)}
            </Text>

            {execution.errorMessage && (
              <Stack space="space.050">
                {execution.errorMessage.split(/\r?\n/).map((line, lineIndex) => (
                  <Text key={lineIndex}>{line || " "}</Text>
                ))}
              </Stack>
            )}

            {execution.runUrl && (
              <Link href={execution.runUrl}>
                Open GitHub Actions run
              </Link>
            )}
          </Stack>

          {index < records.length - 1 && (
            <Text>------------------------------</Text>
          )}
        </React.Fragment>
      ))}

      {!loading && !error && nextCursor && (
        <Button
          onClick={handleLoadMore}
          isDisabled={loadingMore}
        >
          {loadingMore ? 'Loading...' : 'Load more'}
        </Button>
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
