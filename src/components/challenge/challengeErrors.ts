import axios from 'axios'
import { getApiErrorPayload } from '@/components/auth/authFormErrors'
import { NETWORK_MESSAGE } from '@/components/execution/executionErrors'

/**
 * 참여 실패 → 버튼 줄 위 한 줄 (challenge-service `ErrorCode`).
 * 앞의 셋은 목록이 낡아서 난다 — 훅이 목록을 다시 받아 카드가 서버 상태로 바뀐다
 */
const JOIN_MESSAGES: Record<string, string> = {
  CHALLENGE_FULL: '정원이 찼어요.',
  CHALLENGE_ALREADY_ACTIVE: '이미 시작된 챌린지라 참여할 수 없어요.',
  CHALLENGE_ALREADY_JOINED: '이미 참여한 챌린지예요.',
  CHALLENGE_NOT_FOUND: '챌린지를 찾을 수 없어요.',
  CHALLENGE_MEMBER_EXPELLED: '이 챌린지에는 다시 참여할 수 없어요.',
}

export const JOIN_FALLBACK_MESSAGE = '참여하지 못했어요. 잠시 후 다시 시도해 주세요.'

export function joinErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error) && !error.response) return NETWORK_MESSAGE
  const code = getApiErrorPayload(error)?.errorCode
  return (code && JOIN_MESSAGES[code]) || JOIN_FALLBACK_MESSAGE
}
