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

/** 탈퇴 실패 — 다른 기기에서 먼저 나갔거나 챌린지가 사라졌다 */
const LEAVE_MESSAGES: Record<string, string> = {
  NOT_CHALLENGE_MEMBER: '이미 나간 챌린지예요.',
  CHALLENGE_NOT_FOUND: '챌린지를 찾을 수 없어요.',
}

export const LEAVE_FALLBACK_MESSAGE = '나가지 못했어요. 잠시 후 다시 시도해 주세요.'

export function leaveErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error) && !error.response) return NETWORK_MESSAGE
  const code = getApiErrorPayload(error)?.errorCode
  return (code && LEAVE_MESSAGES[code]) || LEAVE_FALLBACK_MESSAGE
}

/** 상세 조회 실패의 종류 — 화면이 셋으로 가른다 */
export function detailErrorKind(error: unknown): 'notMember' | 'notFound' | 'other' {
  const code = getApiErrorPayload(error)?.errorCode
  if (code === 'NOT_CHALLENGE_MEMBER') return 'notMember'
  if (code === 'CHALLENGE_NOT_FOUND') return 'notFound'
  return 'other'
}

/** 서버 검증 실패를 화면 칸으로 — `fields`는 [폼 필드, 문구], `others`는 칸에 붙일 수 없는 문구 */
export interface ServerValidationErrors {
  fields: [string, string][]
  others: string[]
}

/**
 * DTO 검증 실패(`VALIDATION_FAILED` + `data`에 필드별 사유)를 폼 칸에 나눈다(PR ③ 리뷰 2).
 * 서버 필드 이름이 폼과 다를 수 있다 — `@AssertTrue` 메서드는 `dateRangeValid` 같은 이름으로 오고,
 * `targetCount`는 폼에서 주 · 월 칸으로 나뉜다. 그래서 부르는 쪽이 서버 필드 → 폼 필드를 정한다(모르면 null).
 * 사유가 없으면(업무 검증 등 `data` 없음) null — 서버 문구를 그대로 쓰면 된다
 */
export function serverValidationErrors(
  error: unknown,
  formFieldOf: (serverField: string) => string | null
): ServerValidationErrors | null {
  const payload = getApiErrorPayload<Record<string, unknown>>(error)
  if (payload?.errorCode !== 'VALIDATION_FAILED' || !payload.data) return null
  const entries = Object.entries(payload.data).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string'
  )
  if (entries.length === 0) return null

  const result: ServerValidationErrors = { fields: [], others: [] }
  for (const [serverField, message] of entries) {
    const field = formFieldOf(serverField)
    if (field) result.fields.push([field, message])
    else result.others.push(message)
  }
  return result
}
