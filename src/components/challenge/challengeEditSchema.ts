import { z } from 'zod'
import type { UpdateChallengeRequest } from '@/api/challenge'
import type { ChallengeDetail } from '@/types/challenge'
import { daysBetween, isCompleteDate, serverToday } from '@/utils/routine'
import {
  DESCRIPTION_MAX,
  MEMBERS_MAX,
  MEMBERS_MIN,
  PERIOD_MAX_DAYS,
  TITLE_MAX,
  earliestStart,
} from './challengeFormSchema'

/** 대화상자를 여는 두 경우 — 시작 뒤(`locked`)에는 열지 않는다 */
export type EditableMode = 'full' | 'partial'

export interface ChallengeEditFormValues {
  title: string
  description: string
  /** 숫자 입력 — 지우면 빈 문자열 */
  maxMembers: string
  startedAt: string
  endedAt: string
  routineTitle: string
}

export function challengeEditDefaults(challenge: ChallengeDetail): ChallengeEditFormValues {
  return {
    title: challenge.title,
    description: challenge.description,
    maxMembers: String(challenge.maxMembers),
    startedAt: challenge.startedAt,
    endedAt: challenge.endedAt,
    routineTitle: challenge.routineTitle,
  }
}

const base = z.object({
  title: z.string(),
  description: z.string(),
  maxMembers: z.string(),
  startedAt: z.string(),
  endedAt: z.string(),
  routineTitle: z.string(),
})

/**
 * 잠긴 필드는 검증하지 않는다 — 화면에서 바꿀 수 없고 요청에도 싣지 않는다.
 * 시작일은 **바꿨을 때만** 내일 이후인지 본다(P3-2와 같은 이유). 그대로 두면 서버도 보지 않는다
 */
export function challengeEditSchema(challenge: ChallengeDetail, mode: EditableMode) {
  const minMembers = mode === 'partial' ? challenge.maxMembers : MEMBERS_MIN

  return base.superRefine((values, ctx) => {
    if (values.description.length > DESCRIPTION_MAX) {
      ctx.addIssue({
        code: 'custom',
        path: ['description'],
        message: `설명은 ${DESCRIPTION_MAX}자까지 입력할 수 있어요.`,
      })
    }

    const members = Number(values.maxMembers)
    if (!/^\d+$/.test(values.maxMembers) || members < minMembers || members > MEMBERS_MAX) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxMembers'],
        message:
          mode === 'partial'
            ? `정원은 지금(${challenge.maxMembers}명)보다 줄일 수 없어요. ${MEMBERS_MAX}명까지 늘릴 수 있어요.`
            : `최대 인원은 ${MEMBERS_MIN}~${MEMBERS_MAX}명 사이로 입력해 주세요.`,
      })
    }

    if (mode === 'partial') return

    if (values.title.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['title'], message: '챌린지 이름을 입력해 주세요.' })
    } else if (values.title.trim().length > TITLE_MAX) {
      ctx.addIssue({
        code: 'custom',
        path: ['title'],
        message: `챌린지 이름은 ${TITLE_MAX}자까지 입력할 수 있어요.`,
      })
    }
    if (values.routineTitle.trim() === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['routineTitle'],
        message: '루틴 이름을 입력해 주세요.',
      })
    }

    // 두 날짜는 따로 본다 — 둘 다 비었으면 첫 제출에서 둘 다 알린다(PR ③ 리뷰 4와 같다). 범위는 둘 다 있을 때만
    const hasStart = isCompleteDate(values.startedAt)
    const hasEnd = isCompleteDate(values.endedAt)
    if (!hasStart) {
      ctx.addIssue({ code: 'custom', path: ['startedAt'], message: '시작일을 선택해 주세요.' })
    } else if (
      values.startedAt !== challenge.startedAt &&
      values.startedAt < earliestStart(serverToday())
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['startedAt'],
        message: '시작일은 내일부터 정할 수 있어요.',
      })
    }
    if (!hasEnd) {
      ctx.addIssue({ code: 'custom', path: ['endedAt'], message: '종료일을 선택해 주세요.' })
    } else if (hasStart && values.endedAt < values.startedAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['endedAt'],
        message: '종료일은 시작일과 같거나 그 이후여야 해요.',
      })
    } else if (hasStart && daysBetween(values.startedAt, values.endedAt) + 1 > PERIOD_MAX_DAYS) {
      ctx.addIssue({
        code: 'custom',
        path: ['endedAt'],
        message: `기간은 최대 ${PERIOD_MAX_DAYS}일까지 정할 수 있어요.`,
      })
    }
  })
}

/**
 * 폼 값 → 수정 요청. **바뀐 필드만** 싣는다 — 서버는 보낸 필드만 검사하고 바꾼다.
 * `partial`에서는 잠긴 필드를 절대 싣지 않는다(실으면 400). 아무것도 안 바뀌었으면 빈 객체
 */
export function toUpdateChallengeRequest(
  values: ChallengeEditFormValues,
  challenge: ChallengeDetail,
  mode: EditableMode
): UpdateChallengeRequest {
  const body: UpdateChallengeRequest = {}
  const description = values.description.trim()
  if (description !== challenge.description) body.description = description
  const maxMembers = Number(values.maxMembers)
  if (maxMembers !== challenge.maxMembers) body.maxMembers = maxMembers
  if (mode === 'partial') return body

  const title = values.title.trim()
  if (title !== challenge.title) body.title = title
  const routineTitle = values.routineTitle.trim()
  if (routineTitle !== challenge.routineTitle) body.routineTitle = routineTitle
  if (values.startedAt !== challenge.startedAt) body.startedAt = values.startedAt
  if (values.endedAt !== challenge.endedAt) body.endedAt = values.endedAt
  return body
}
