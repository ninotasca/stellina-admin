import { createCredentialStore } from '@ninotasca/web-platform/auth'
export const credentialStore = createCredentialStore()

export type AuthenticationRejection = {
  generation: number
  waitForRecovery?: (request: Promise<void>) => void
}
