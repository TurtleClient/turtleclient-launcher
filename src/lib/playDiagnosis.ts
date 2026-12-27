import { serviceError } from './turtleclient'
import type { TurtleResourceCheck } from './turtleclient'
import type { PlayAccess } from './useTurtleRuntime'

export function playDiagnosis(access: PlayAccess, failure?: string, resources?: TurtleResourceCheck) {
  if (access === 'signed-out') return { message: 'Turtle: sign in with a Microsoft Minecraft account.', action: 'account' } as const
  if (access === 'denied') return { message: 'Turtle: play access required', action: 'verify-access' } as const
  if (access === 'unavailable') return { message: 'Turtle: could not check play access', action: 'verify-access' } as const
  if (access === 'checking') return undefined
  if (failure) {
    const message = serviceError(failure)
    const action = /update|executable/.test(failure) ? 'update'
      : /resources_source|settings|game_dir|log_failed|session_failed/.test(failure) ? 'settings'
      : /resources/.test(failure) ? 'resources'
      : /auth|login/.test(failure) ? 'account'
      : 'retry'
    return { message, action }
  }
  if (resources?.source_invalid) return { message: 'Turtle: choose an existing Minecraft or Modrinth folder above.', action: 'settings' } as const
  if (resources?.issue && !resources.detected) return { message: 'Turtle: Minecraft resources will be prepared when you play.', action: 'resources' } as const
}
