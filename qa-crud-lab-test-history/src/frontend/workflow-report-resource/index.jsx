import React from 'react';

import ForgeReconciler, {
  Heading,
  Stack,
  Text,
  useProductContext,
} from '@forge/react';

function App() {
  const context = useProductContext();
  const projectKey = context?.extension?.project?.key;

  return (
    <Stack space="space.200">
      <Heading as="h2">Workflow Execution Report</Heading>
      <Text>Project: {projectKey || 'Loading project context...'}</Text>
      <Text>Workflow-level execution reporting will appear here.</Text>
      <Text>
        Existing per-test execution history remains available on each Test Case.
      </Text>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
