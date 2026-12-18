import { defineBackend } from '@aws-amplify/backend'
import { RemovalPolicy } from 'aws-cdk-lib'
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb'
import { auth } from './auth/resource'
import { data } from './data/resource'
import { reportHazard } from './functions/report-hazard/resource'

const backend = defineBackend({ auth, data, reportHazard })

/**
 * Hazards table (design doc 8.1). Partition key geohash5 so every read is a
 * Query on one ~5 km cell, never a Scan. Sort key createdAtMs#id so a retried
 * report hits the same item. DynamoDB TTL deletes hazards after 10 minutes.
 */
const hazardsStack = backend.createStack('hazards')
const hazardsTable = new Table(hazardsStack, 'Hazards', {
  partitionKey: { name: 'geohash5', type: AttributeType.STRING },
  sortKey: { name: 'sk', type: AttributeType.STRING },
  timeToLiveAttribute: 'expiresAt',
  // Provisioned 5/5 stays inside DynamoDB's always-free 25 RCU/25 WCU.
  billingMode: BillingMode.PROVISIONED,
  readCapacity: 5,
  writeCapacity: 5,
  // Hazards live 10 minutes; nothing here is worth keeping after teardown.
  removalPolicy: RemovalPolicy.DESTROY,
})

// Least privilege: the function can read and write this one table only.
hazardsTable.grantReadWriteData(backend.reportHazard.resources.lambda)
backend.reportHazard.addEnvironment('HAZARDS_TABLE', hazardsTable.tableName)
