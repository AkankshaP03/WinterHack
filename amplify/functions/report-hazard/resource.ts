import { defineFunction } from '@aws-amplify/backend'

export const reportHazard = defineFunction({
  name: 'report-hazard',
  entry: './handler.ts',
  // Part of the brake-to-alert path, so fail fast and let the phone retry.
  timeoutSeconds: 5,
  memoryMB: 256,
  // Keep the function in the data stack: it is the data API's handler, and a
  // separate stack would create a circular dependency between the two.
  resourceGroupName: 'data',
})
