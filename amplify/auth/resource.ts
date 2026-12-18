import { defineAuth } from '@aws-amplify/backend'

/**
 * FogLine has no user accounts (FogLine rule 5). Phones use the identity
 * pool's guest access, which Amplify enables by default. Amplify Gen 2 still
 * needs a login method declared for the user pool; no screen ever uses it.
 */
export const auth = defineAuth({
  loginWith: { email: true },
})
